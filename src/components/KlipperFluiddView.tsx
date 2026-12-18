import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Terminal,
} from 'lucide-react';
import { HardwareSettings, ParameterValues, ProcessProfile } from '../types/orca';
import { copyTextSafely } from '../utils/orcaPreset';

interface KlipperFluiddViewProps {
  processes: ProcessProfile[];
  settings: HardwareSettings;
  selectedProcessId: string | null;
  onApplyProcessAccels: (
    processId: string,
    patch: ParameterValues,
    message: string
  ) => void;
  onNotify: (text: string, tone?: 'ok' | 'error') => void;
}

interface KlipperErrorItem {
  id: string;
  title: string;
  keywords: string[];
  cause: string;
  fix: string;
  command: string;
}

interface KlipperTuningState {
  shaperTypeX: string;
  shaperFreqX: number;
  shaperTypeY: string;
  shaperFreqY: number;
  maxAccel: number;
  squareCornerVelocity: number;
  startGcode: string;
  endGcode: string;
  m600Macro: string;
}

const KLIPPER_STORAGE_KEY = 'orcabaza_klipper_v1';

const SHAPER_TYPES = ['zv', 'mzv', 'zvd', 'ei', '2hump_ei', '3hump_ei'];

const DEFAULT_START_GCODE = `; === OrcaSlicer Start G-code — Anycubic Kobra 3 V2 (Rinkhals/Klipper) ===
; Środowisko: garaż ok. 13°C — krótkie wygrzanie stołu (heat soak)
M104 S150 ; wstępne nagrzanie dyszy (bez wyciekania)
M140 S[bed_temperature_initial_layer_single]
M190 S[bed_temperature_initial_layer_single]
G4 P120000 ; 2 min wygrzania stołu w chłodnym garażu (skróć do P60000 jeśli już ciepły)
G28 ; bazowanie osi X/Y/Z
BED_MESH_PROFILE LOAD=default ; lub BED_MESH_CALIBRATE jeśli robisz nową siatkę
G92 E0
G1 Z2.0 F3000
G1 X5 Y10 F6000
M109 S[nozzle_temperature_initial_layer] ; czekaj na docelową temp. dyszy
; Linia czyszcząca (purge line)
G1 Z0.28 F1200
G1 X5 Y120 E12 F1500
G1 X5.6 Y120 F5000
G1 X5.6 Y20 E22 F1500
G92 E0
G1 Z1.5 F3000`;

const DEFAULT_END_GCODE = `; === OrcaSlicer End G-code — Bezpieczne zakończenie (Klipper) ===
G91 ; tryb względny
G1 E-1.2 F2400 ; lekka retrakcja na koniec
G1 Z5 F1800 ; podnieś dyszę nad detal
G90 ; tryb bezwzględny
G1 X5 Y220 F6000 ; wyjedź stołem do przodu (odbieranie wydruku)
M104 S0 ; wyłącz grzałkę dyszy
M140 S0 ; wyłącz grzałkę stołu
M106 S0 ; wyłącz wentylator chłodzenia wydruku
M84 ; wyłącz silniki krokowe`;

const DEFAULT_M600_MACRO = `; === Makro M600 / PAUSE — Zmiana filamentu (printer.cfg) ===
[gcode_macro M600]
description: Pauza i wyjazd głowicy do wymiany filamentu
gcode:
  SAVE_GCODE_STATE NAME=M600_state
  PAUSE
  G91
  G1 E-2.0 F2100
  G1 Z15 F1800
  G90
  G1 X10 Y10 F6000
  G91
  G1 E-35 F600 ; bezpieczne wysunięcie filamentu z dyszy
  G90
  RESTORE_GCODE_STATE NAME=M600_state`;

const DEFAULT_TUNING: KlipperTuningState = {
  shaperTypeX: 'mzv',
  shaperFreqX: 54.2,
  shaperTypeY: 'ei',
  shaperFreqY: 41.6,
  maxAccel: 10000,
  squareCornerVelocity: 5.0,
  startGcode: DEFAULT_START_GCODE,
  endGcode: DEFAULT_END_GCODE,
  m600Macro: DEFAULT_M600_MACRO,
};

const KLIPPER_ERRORS: KlipperErrorItem[] = [
  {
    id: 'move-out-of-range',
    title: 'Move out of range',
    keywords: ['move', 'range', 'os', 'x', 'y', 'z', 'ekstruder', 'koniec', 'poczatek'],
    cause: 'Ruch głowicy lub ekstrudera wykracza poza zdefiniowane `position_max` / `position_min` albo `max_extrude_only_distance` (np. po pauzie, błędnym End G-code lub za dużej linii purge).',
    fix: 'Sprawdź w OrcaSlicer, czy Start/End G-code nie używa współrzędnych poza stołem (np. Y250 na stole 250 mm bez marginesu) i czy przed `G1 Z+...` jest ustawiony tryb względny `G91` (a potem powrót do `G90`).',
    command: 'GET_POSITION',
  },
  {
    id: 'unknown-command',
    title: 'Unknown command',
    keywords: ['unknown', 'command', 'makro', 'start', 'm600', 'exclude', 'orca'],
    cause: 'OrcaSlicer wysyła komendę lub makro (np. `PRINT_START`, `M600`, `SET_PRINT_STATS_INFO`, `EXCLUDE_OBJECT_DEFINE`), którego brakuje w `printer.cfg`.',
    fix: 'Usuń nieużywane wywołanie ze Start G-code w OrcaSlicer albo dodaj brakujące makro / sekcję `[exclude_object]` do `printer.cfg` i zrestartuj firmware.',
    command: 'RESTART',
  },
  {
    id: 'timer-too-close',
    title: 'Timer too close / MCU shutdown',
    keywords: ['timer', 'close', 'mcu', 'shutdown', 'przeciazenie', 'cpu', 'kamera'],
    cause: 'Przeciążenie procesora hosta (kamera o wysokim FPS, logowanie, zbyt ciężka siatka lub mikrosekundowy lag USB/komunikacji przy dużym przyspieszeniu).',
    fix: 'Obniż rozdzielczość/FPS kamery w Fluidd/Mainsail, wyłącz zbędne wtyczki w Rinkhals i nie ustawiaj przesadnie niskiego `resolution` w `[gcode_arcs]`.',
    command: 'FIRMWARE_RESTART',
  },
  {
    id: 'heater-rate',
    title: 'Heater not heating at expected rate',
    keywords: ['heater', 'heating', 'rate', 'pid', '60w', 'termistor', 'garaz', '13'],
    cause: 'Grzałka 60W w chłodnym garażu (~13°C) lub przy silnym przeciągu nagrzewa się wolniej, niż oczekuje domyślny limit Klippera. Może też oznaczać poluzowany termistor lub rozjechany PID.',
    fix: 'Wykonaj kalibrację PID w temperaturze roboczej (dysza 220°C / stół 65°C) przy zamkniętych oknach, sprawdź silikonową skarpetę na bloku i złącze termistora.',
    command: 'PID_CALIBRATE HEATER=extruder TARGET=220',
  },
  {
    id: 'extrude-below-min',
    title: 'Extrude below minimum temp',
    keywords: ['extrude', 'minimum', 'temp', 'zimna', 'dysza', '170'],
    cause: 'Zabezpieczenie Klippera (`min_extrude_temp`, zwykle 170°C) zablokowało próbę podania lub cofnięcia filamentu przy zimnej lub jeszcze nagrzewającej się dyszy.',
    fix: 'Upewnij się, że w Start G-code stoi `M109 S...` (czekaj na temperaturę) przed linią czyszczącą `G1 ... E...`, a nie samo `M104 S...`.',
    command: 'M109 S210',
  },
];

function loadTuningState(): KlipperTuningState {
  try {
    const raw = localStorage.getItem(KLIPPER_STORAGE_KEY);
    if (!raw) return DEFAULT_TUNING;
    const parsed = JSON.parse(raw) as Partial<KlipperTuningState>;
    return {
      shaperTypeX: typeof parsed.shaperTypeX === 'string' ? parsed.shaperTypeX : DEFAULT_TUNING.shaperTypeX,
      shaperFreqX: Number.isFinite(Number(parsed.shaperFreqX)) ? Number(parsed.shaperFreqX) : DEFAULT_TUNING.shaperFreqX,
      shaperTypeY: typeof parsed.shaperTypeY === 'string' ? parsed.shaperTypeY : DEFAULT_TUNING.shaperTypeY,
      shaperFreqY: Number.isFinite(Number(parsed.shaperFreqY)) ? Number(parsed.shaperFreqY) : DEFAULT_TUNING.shaperFreqY,
      maxAccel: Number.isFinite(Number(parsed.maxAccel)) ? Number(parsed.maxAccel) : DEFAULT_TUNING.maxAccel,
      squareCornerVelocity: Number.isFinite(Number(parsed.squareCornerVelocity))
        ? Number(parsed.squareCornerVelocity)
        : DEFAULT_TUNING.squareCornerVelocity,
      startGcode: typeof parsed.startGcode === 'string' ? parsed.startGcode : DEFAULT_START_GCODE,
      endGcode: typeof parsed.endGcode === 'string' ? parsed.endGcode : DEFAULT_END_GCODE,
      m600Macro: typeof parsed.m600Macro === 'string' ? parsed.m600Macro : DEFAULT_M600_MACRO,
    };
  } catch {
    return DEFAULT_TUNING;
  }
}

export function KlipperFluiddView({
  processes,
  settings,
  selectedProcessId,
  onApplyProcessAccels,
  onNotify,
}: KlipperFluiddViewProps) {
  const [tuning, setTuning] = useState<KlipperTuningState>(() => loadTuningState());
  const [errorQuery, setErrorQuery] = useState('');
  const [activeGcodeTab, setActiveGcodeTab] = useState<'start' | 'end' | 'm600'>('start');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [targetProcId, setTargetProcId] = useState<string>(
    selectedProcessId || processes[0]?.id || ''
  );

  useEffect(() => {
    try {
      localStorage.setItem(KLIPPER_STORAGE_KEY, JSON.stringify(tuning));
    } catch {
      // Ignore storage quota errors
    }
  }, [tuning]);

  const activeProcess = useMemo(
    () => processes.find((p) => p.id === targetProcId) || processes[0] || null,
    [processes, targetProcId]
  );

  const filteredErrors = useMemo(() => {
    const q = errorQuery.trim().toLowerCase();
    if (!q) return KLIPPER_ERRORS;
    return KLIPPER_ERRORS.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.cause.toLowerCase().includes(q) ||
        item.fix.toLowerCase().includes(q) ||
        item.command.toLowerCase().includes(q) ||
        item.keywords.some((k) => k.includes(q))
    );
  }, [errorQuery]);

  const round100 = (n: number) => Math.max(500, Math.round(n / 100) * 100);
  const maxAccel = Math.max(1000, Number(tuning.maxAccel) || 10000);
  const outerMin = round100(maxAccel * 0.3);
  const outerRec = round100(maxAccel * 0.4);
  const outerMax = round100(maxAccel * 0.5);
  const innerMin = round100(maxAccel * 0.6);
  const innerRec = round100(maxAccel * 0.7);
  const innerMax = round100(maxAccel * 0.8);
  const travelRec = round100(maxAccel);

  const inputShaperSnippet = useMemo(
    () =>
      [
        '[input_shaper]',
        `shaper_type_x: ${tuning.shaperTypeX}`,
        `shaper_freq_x: ${tuning.shaperFreqX}`,
        `shaper_type_y: ${tuning.shaperTypeY}`,
        `shaper_freq_y: ${tuning.shaperFreqY}`,
        '',
        '[printer]',
        `max_accel: ${Math.round(maxAccel)}`,
        `square_corner_velocity: ${tuning.squareCornerVelocity}`,
      ].join('\n'),
    [tuning, maxAccel]
  );

  const handleCopy = async (id: string, text: string, msg: string) => {
    const ok = await copyTextSafely(text);
    if (ok) {
      setCopiedId(id);
      onNotify(msg);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 1800);
    } else {
      onNotify('Nie udało się skopiować do schowka', 'error');
    }
  };

  const currentGcode =
    activeGcodeTab === 'start'
      ? tuning.startGcode
      : activeGcodeTab === 'end'
        ? tuning.endGcode
        : tuning.m600Macro;

  const setCurrentGcode = (val: string) => {
    setTuning((prev) => ({
      ...prev,
      ...(activeGcodeTab === 'start'
        ? { startGcode: val }
        : activeGcodeTab === 'end'
          ? { endGcode: val }
          : { m600Macro: val }),
    }));
  };

  const resetCurrentGcode = () => {
    setCurrentGcode(
      activeGcodeTab === 'start'
        ? DEFAULT_START_GCODE
        : activeGcodeTab === 'end'
          ? DEFAULT_END_GCODE
          : DEFAULT_M600_MACRO
    );
    onNotify('Przywrócono domyślny szablon G-code');
  };

  const inputClass =
    'w-full rounded-md bg-[#171e2b] border border-[#232d3f] px-3 py-2 text-xs sm:text-sm font-mono tabular-nums text-[#eef2f6] focus:border-amber-500 focus:outline-none';

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-8">
      {/* Header */}
      <div className="border-b border-[#232d3f] pb-5">
        <div className="flex items-center gap-2.5">
          <Terminal className="w-5 h-5 text-amber-400 shrink-0" />
          <h1 className="text-2xl font-semibold text-[#eef2f6]">
            Klipper & Fluidd (G-code)
          </h1>
        </div>
        <p className="text-sm text-[#9aa6b8] mt-1">
          Ściąga błędów, kalkulator przyspieszeń pod Input Shaping oraz edytowalna biblioteka Start / End G-code i M600 dla {settings.printerName} ({settings.ambientLocation}, ok. {settings.ambientTempC}°C).
        </p>
      </div>

      {/* SECTION 1: Error Troubleshooting */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-[#eef2f6]">
              1. Rozwiązywanie błędów G-code i Fluidd / Mainsail
            </h2>
            <p className="text-xs text-[#9aa6b8] mt-0.5">
              Najczęstsze komunikaty błędów wraz z przyczyną, poprawką i komendą do konsoli.
            </p>
          </div>
          <div className="relative w-full sm:w-72 shrink-0">
            <Search className="w-3.5 h-3.5 text-[#6f7e94] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={errorQuery}
              onChange={(e) => setErrorQuery(e.target.value)}
              placeholder="Szukaj błędu (np. PID, range, M600)..."
              className="w-full rounded-md bg-[#111620] border border-[#232d3f] pl-8 pr-3 py-2 text-xs text-[#eef2f6] placeholder:text-[#6f7e94] focus:border-amber-500 focus:outline-none"
            />
          </div>
        </div>

        {filteredErrors.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[#313f57] p-8 text-center text-xs text-[#6f7e94]">
            Brak błędów pasujących do zapytania „{errorQuery}”.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3">
            {filteredErrors.map((err) => {
              const isCopied = copiedId === err.id;
              return (
                <article
                  key={err.id}
                  className="rounded-lg border border-[#232d3f] bg-[#111620] p-4 sm:p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="text-sm sm:text-base font-mono font-semibold text-amber-300">
                      {err.title}
                    </h3>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopy(err.id, err.command, `Skopiowano komendę: ${err.command}`)
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#313f57] bg-[#171e2b] text-[#c5d0df] hover:border-amber-500/50 hover:text-[#eef2f6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {isCopied ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {isCopied ? 'Skopiowano' : 'Kopiuj komendę'}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs leading-relaxed">
                    <div className="rounded-md bg-[#0e131c] border border-[#1d2636] p-3 space-y-1">
                      <div className="text-[11px] font-semibold text-[#9aa6b8]">Przyczyna</div>
                      <p className="text-[#dbe3ee]">{err.cause}</p>
                    </div>
                    <div className="rounded-md bg-[#0e131c] border border-[#1d2636] p-3 space-y-1">
                      <div className="text-[11px] font-semibold text-sky-300">
                        Jak naprawić (OrcaSlicer / printer.cfg)
                      </div>
                      <p className="text-[#dbe3ee]">{err.fix}</p>
                    </div>
                    <div className="rounded-md bg-[#0e131c] border border-[#1d2636] p-3 space-y-1.5">
                      <div className="text-[11px] font-semibold text-emerald-300">
                        Komenda do konsoli Fluidda
                      </div>
                      <code className="block font-mono text-xs text-amber-200 break-all select-all">
                        {err.command}
                      </code>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* SECTION 2: Acceleration, Input Shaping & PID */}
      <section className="rounded-lg border border-[#232d3f] bg-[#111620] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-[#232d3f] pb-4">
          <div>
            <h2 className="text-lg font-semibold text-[#eef2f6]">
              2. Przyspieszenia, Input Shaping i PID (Kalkulator / Ściąga)
            </h2>
            <p className="text-xs text-[#9aa6b8] mt-0.5">
              Zapisane wyniki z Klippera oraz automatyczne bezpieczne limity przyspieszeń do profili procesu.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              handleCopy(
                'shaper-cfg',
                inputShaperSnippet,
                'Skopiowano blok [input_shaper] i [printer]'
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#313f57] bg-[#171e2b] text-[#c5d0df] hover:border-amber-500/50 hover:text-[#eef2f6] transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start lg:self-auto"
          >
            {copiedId === 'shaper-cfg' ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            Kopiuj blok [input_shaper]
          </button>
        </div>

        {/* Inputs Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="flex flex-col gap-1">
            <label htmlFor="klip-shaper-x" className="text-[11px] font-medium text-[#c5d0df]">
              shaper_type_x
            </label>
            <select
              id="klip-shaper-x"
              value={tuning.shaperTypeX}
              onChange={(e) => setTuning((p) => ({ ...p, shaperTypeX: e.target.value }))}
              className={`${inputClass} cursor-pointer`}
            >
              {SHAPER_TYPES.map((t) => (
                <option key={t} value={t} className="bg-[#111620]">
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="klip-freq-x" className="text-[11px] font-medium text-[#c5d0df]">
              shaper_freq_x (Hz)
            </label>
            <input
              id="klip-freq-x"
              type="number"
              step={0.2}
              value={tuning.shaperFreqX}
              onChange={(e) => setTuning((p) => ({ ...p, shaperFreqX: Number(e.target.value) }))}
              className={inputClass}
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="klip-shaper-y" className="text-[11px] font-medium text-[#c5d0df]">
              shaper_type_y
            </label>
            <select
              id="klip-shaper-y"
              value={tuning.shaperTypeY}
              onChange={(e) => setTuning((p) => ({ ...p, shaperTypeY: e.target.value }))}
              className={`${inputClass} cursor-pointer`}
            >
              {SHAPER_TYPES.map((t) => (
                <option key={t} value={t} className="bg-[#111620]">
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="klip-freq-y" className="text-[11px] font-medium text-[#c5d0df]">
              shaper_freq_y (Hz)
            </label>
            <input
              id="klip-freq-y"
              type="number"
              step={0.2}
              value={tuning.shaperFreqY}
              onChange={(e) => setTuning((p) => ({ ...p, shaperFreqY: Number(e.target.value) }))}
              className={inputClass}
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="klip-max-accel" className="text-[11px] font-medium text-[#c5d0df]">
              max_accel (mm/s²)
            </label>
            <input
              id="klip-max-accel"
              type="number"
              step={500}
              min={1000}
              max={30000}
              value={tuning.maxAccel}
              onChange={(e) => setTuning((p) => ({ ...p, maxAccel: Number(e.target.value) }))}
              className={inputClass}
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="klip-scv" className="text-[11px] font-medium text-[#c5d0df]">
              square_corner_vel.
            </label>
            <input
              id="klip-scv"
              type="number"
              step={0.5}
              min={1}
              max={20}
              value={tuning.squareCornerVelocity}
              onChange={(e) =>
                setTuning((p) => ({ ...p, squareCornerVelocity: Number(e.target.value) }))
              }
              className={inputClass}
            />
          </div>
        </div>

        {/* Calculated Safe Process Acceleration Limits */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="rounded-md border border-[#232d3f] bg-[#0e131c] p-4 space-y-1">
            <div className="text-[11px] text-[#9aa6b8]">Obrys zewnętrzny (30–50%)</div>
            <div className="text-xl font-mono font-semibold tabular-nums text-amber-300">
              {outerRec} mm/s²
            </div>
            <div className="text-[11px] font-mono tabular-nums text-[#6f7e94]">
              Zakres: {outerMin} – {outerMax} mm/s²
            </div>
          </div>
          <div className="rounded-md border border-[#232d3f] bg-[#0e131c] p-4 space-y-1">
            <div className="text-[11px] text-[#9aa6b8]">Obrys wewnętrzny (60–80%)</div>
            <div className="text-xl font-mono font-semibold tabular-nums text-sky-300">
              {innerRec} mm/s²
            </div>
            <div className="text-[11px] font-mono tabular-nums text-[#6f7e94]">
              Zakres: {innerMin} – {innerMax} mm/s²
            </div>
          </div>
          <div className="rounded-md border border-[#232d3f] bg-[#0e131c] p-4 space-y-1">
            <div className="text-[11px] text-[#9aa6b8]">Ruch jałowy / Travel (100%)</div>
            <div className="text-xl font-mono font-semibold tabular-nums text-emerald-400">
              {travelRec} mm/s²
            </div>
            <div className="text-[11px] font-mono tabular-nums text-[#6f7e94]">
              Limit z printer.cfg: {Math.round(maxAccel)} mm/s²
            </div>
          </div>
        </div>

        {/* Apply to process row */}
        {activeProcess && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#232d3f]">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xs text-[#9aa6b8] whitespace-nowrap">Proces docelowy:</span>
              <select
                value={activeProcess.id}
                onChange={(e) => setTargetProcId(e.target.value)}
                className="rounded-md bg-[#171e2b] border border-[#232d3f] px-3 py-1.5 text-xs text-[#eef2f6] focus:border-amber-500 focus:outline-none cursor-pointer max-w-xs"
              >
                {processes.map((p) => (
                  <option key={p.id} value={p.id} className="bg-[#111620]">
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() =>
                onApplyProcessAccels(
                  activeProcess.id,
                  {
                    accelNormal: Math.round(maxAccel),
                    accelOuterWall: outerRec,
                    accelInnerWall: innerRec,
                    accelTravel: travelRec,
                  },
                  `Zapisano przyspieszenia (${outerRec}/${innerRec}/${travelRec} mm/s²) w „${activeProcess.name}”`
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-amber-500 text-[#0b0e14] hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Zastosuj przyspieszenia do procesu
            </button>
          </div>
        )}

        {/* Quick Calibration Copy Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-3 border-t border-[#232d3f]">
          {[
            {
              id: 'pid-nozzle',
              label: 'Kopiuj blok PID dyszy (60W)',
              cmd: 'PID_CALIBRATE HEATER=extruder TARGET=220',
            },
            {
              id: 'pid-bed',
              label: 'Kopiuj PID stołu',
              cmd: 'PID_CALIBRATE HEATER=heater_bed TARGET=65',
            },
            {
              id: 'save-cfg',
              label: 'Kopiuj SAVE_CONFIG',
              cmd: 'SAVE_CONFIG',
            },
            {
              id: 'shaper-test',
              label: 'Kopiuj test Input Shaper',
              cmd: 'SHAPER_CALIBRATE',
            },
          ].map((btn) => {
            const isCopied = copiedId === btn.id;
            return (
              <button
                key={btn.id}
                type="button"
                onClick={() => handleCopy(btn.id, btn.cmd, `Skopiowano: ${btn.cmd}`)}
                className="flex flex-col items-start gap-1 rounded-md border border-[#313f57] bg-[#171e2b] px-3 py-2.5 text-left hover:border-amber-500/60 transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#eef2f6]">
                  {isCopied ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  )}
                  {btn.label}
                </span>
                <code className="text-[10px] font-mono text-[#6f7e94] truncate w-full">
                  {btn.cmd}
                </code>
              </button>
            );
          })}
        </div>
      </section>

      {/* SECTION 3: Start / End G-code & M600 Library */}
      <section className="rounded-lg border border-[#232d3f] bg-[#111620] overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-[#232d3f] space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold text-[#eef2f6]">
                3. Biblioteka Start / End G-code (OrcaSlicer → Klipper)
              </h2>
              <p className="text-xs text-[#9aa6b8] mt-0.5">
                Edytowalne szablony zapisywane automatycznie w przeglądarce (`localStorage`).
              </p>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-emerald-400/90 shrink-0">
              <Save className="w-3.5 h-3.5" />
              Autozapis aktywny
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'start', label: 'Start G-code (Rinkhals / 13°C)' },
                { id: 'end', label: 'End G-code (odparkowanie)' },
                { id: 'm600', label: 'Zmiana filamentu (M600 / PAUSE)' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveGcodeTab(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                  activeGcodeTab === tab.id
                    ? 'border-amber-500 bg-amber-500 text-[#0b0e14] font-semibold'
                    : 'border-[#2a3549] bg-[#171e2b] text-[#9aa6b8] hover:text-[#eef2f6]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-5 sm:p-6 bg-[#0e131c] space-y-3">
          <textarea
            rows={14}
            value={currentGcode}
            onChange={(e) => setCurrentGcode(e.target.value)}
            aria-label="Edytor szablonu G-code"
            spellCheck={false}
            className="w-full rounded-md bg-[#111620] border border-[#232d3f] p-4 font-mono text-xs leading-relaxed text-[#dbe3ee] focus:border-amber-500 focus:outline-none resize-y"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={resetCurrentGcode}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-[#313f57] text-[#9aa6b8] hover:text-[#eef2f6] hover:bg-[#171e2b] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Przywróć domyślny szablon
            </button>

            <button
              type="button"
              onClick={() =>
                handleCopy(
                  `gcode-${activeGcodeTab}`,
                  currentGcode,
                  'Skopiowano szablon G-code do schowka'
                )
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-amber-500 text-[#0b0e14] hover:bg-amber-400 transition-colors cursor-pointer"
            >
              {copiedId === `gcode-${activeGcodeTab}` ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              {copiedId === `gcode-${activeGcodeTab}` ? 'Skopiowano G-code' : 'Kopiuj G-code'}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
