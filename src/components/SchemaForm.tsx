import React, { useMemo } from 'react';
import { ChevronDown, ChevronRight, Lock } from 'lucide-react';
import { DependencyImpact } from '../data/rulesEngine';
import {
  FieldDefinition,
  ParameterValues,
  SchemaSection,
} from '../types/orca';
import { DependencyImpactPanel } from './DependencyImpactPanel';

interface SchemaFormProps {
  sections: SchemaSection[];
  schema: FieldDefinition[];
  values: ParameterValues;
  openSections: Record<string, boolean>;
  onToggleSection: (sectionId: string) => void;
  onChangeField: (key: string, value: string | number | boolean) => void;
  brands?: string[];
  materials?: string[];
  highlightedKey?: string | null;
  lockedKeys?: Record<string, string>;
  inlineImpact?: DependencyImpact | null;
  onApplySuggestions?: () => void;
  onFocusField?: (key: string) => void;
  onDismissImpact?: () => void;
  renderLabelAction?: (field: FieldDefinition, values: ParameterValues) => React.ReactNode;
  renderAfterField?: (field: FieldDefinition, values: ParameterValues) => React.ReactNode;
  idPrefix: string;
}

export function SchemaForm({
  sections,
  schema,
  values,
  openSections,
  onToggleSection,
  onChangeField,
  brands = [],
  materials = [],
  highlightedKey,
  lockedKeys = {},
  inlineImpact = null,
  onApplySuggestions,
  onFocusField,
  onDismissImpact,
  renderLabelAction,
  renderAfterField,
  idPrefix,
}: SchemaFormProps) {
  const fieldsBySection = useMemo(() => {
    const map = new Map<string, FieldDefinition[]>();
    for (const section of sections) {
      map.set(section.id, []);
    }
    for (const field of schema) {
      const list = map.get(field.category);
      if (list) list.push(field);
    }
    return map;
  }, [sections, schema]);

  const renderField = (field: FieldDefinition) => {
    const val = values[field.key];
    const inputId = `${idPrefix}-${field.key}`;
    const isHighlighted = highlightedKey === field.key;
    const lockedReason = lockedKeys[field.key];
    const isLocked = Boolean(lockedReason);

    const baseInputClass = `w-full rounded-md border px-3 py-2 text-sm transition-colors focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500/40 ${
      isLocked
        ? 'bg-[#0e131c] border-[#1d2636] text-[#6f7e94] cursor-not-allowed'
        : 'bg-[#171e2b] border-[#232d3f] text-[#eef2f6] placeholder:text-[#6f7e94]'
    }`;

    const wrapperClass = `group flex flex-col gap-1.5 p-2 -m-2 transition-colors ${
      field.fullWidth ? 'sm:col-span-2 lg:col-span-3' : ''
    } ${isHighlighted ? 'field-highlight' : ''} ${isLocked ? 'opacity-70' : ''}`;

    if (field.type === 'boolean') {
      const checked = Boolean(val);
      return (
        <div key={field.key} id={inputId} className={wrapperClass}>
          <div className="flex items-start justify-between gap-3 pt-1">
            <div className="min-w-0">
              <label
                htmlFor={`${inputId}-input`}
                className="text-sm font-medium text-[#eef2f6] flex items-center gap-1.5 cursor-pointer"
              >
                {isLocked && <Lock className="w-3 h-3 text-[#6f7e94] shrink-0" />}
                <span>{field.label}</span>
              </label>
              <span className="text-xs text-[#6f7e94] block">{field.enLabel}</span>
            </div>
            <button
              id={`${inputId}-input`}
              type="button"
              role="switch"
              disabled={isLocked}
              aria-checked={checked}
              onClick={() => onChangeField(field.key, !checked)}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 ${
                isLocked ? 'cursor-not-allowed' : 'cursor-pointer'
              } ${
                checked
                  ? 'bg-amber-500 border-amber-400'
                  : 'bg-[#171e2b] border-[#313f57]'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-[#0b0e14] transition-transform ${
                  checked ? 'translate-x-6' : 'translate-x-1 bg-[#9aa6b8]'
                }`}
              />
            </button>
          </div>
          {lockedReason ? (
            <p className="text-[11px] text-[#6f7e94] leading-snug">{lockedReason}</p>
          ) : (
            field.description && (
              <p className="text-xs text-[#6f7e94] leading-relaxed">{field.description}</p>
            )
          )}
        </div>
      );
    }

    return (
      <div key={field.key} id={inputId} className={wrapperClass}>
        <div className="flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-baseline gap-2 min-w-0">
            <label
              htmlFor={`${inputId}-input`}
              className={`text-xs font-medium truncate flex items-center gap-1.5 ${
                isLocked ? 'text-[#6f7e94]' : 'text-[#c5d0df]'
              }`}
              title={field.label}
            >
              {isLocked && <Lock className="w-3 h-3 shrink-0" />}
              <span className="truncate">{field.label}</span>
            </label>
            <span className="text-[11px] text-[#6f7e94] truncate shrink-0">
              {field.enLabel}
            </span>
          </div>
          {renderLabelAction?.(field, values)}
        </div>

        {field.type === 'textarea' && (
          <textarea
            id={`${inputId}-input`}
            rows={4}
            disabled={isLocked}
            value={String(val ?? '')}
            placeholder={field.placeholder}
            onChange={(e) => onChangeField(field.key, e.target.value)}
            className={`${baseInputClass} resize-y leading-relaxed`}
          />
        )}

        {field.type === 'text' && (
          <input
            id={`${inputId}-input`}
            type="text"
            disabled={isLocked}
            value={String(val ?? '')}
            placeholder={field.placeholder}
            onChange={(e) => onChangeField(field.key, e.target.value)}
            className={baseInputClass}
          />
        )}

        {field.type === 'date' && (
          <input
            id={`${inputId}-input`}
            type="date"
            disabled={isLocked}
            value={String(val ?? '')}
            onChange={(e) => onChangeField(field.key, e.target.value)}
            className={`${baseInputClass} font-mono tabular-nums`}
          />
        )}

        {field.type === 'number' && (
          <div className="relative flex items-center">
            <input
              id={`${inputId}-input`}
              type="number"
              disabled={isLocked}
              step={field.step ?? 'any'}
              min={field.min}
              max={field.max}
              value={val === '' || val === undefined ? '' : Number(val)}
              onChange={(e) => {
                const raw = e.target.value;
                onChangeField(field.key, raw === '' ? '' : Number(raw));
              }}
              className={`${baseInputClass} font-mono tabular-nums ${
                field.unit ? 'pr-16' : ''
              }`}
            />
            {field.unit && (
              <span className="pointer-events-none absolute right-3 text-xs font-mono text-[#6f7e94]">
                {field.unit}
              </span>
            )}
          </div>
        )}

        {field.type === 'color' && (
          <div className="flex items-center gap-2">
            <input
              id={`${inputId}-input`}
              type="color"
              disabled={isLocked}
              value={/^#[0-9a-fA-F]{6}$/.test(String(val)) ? String(val) : '#64748b'}
              onChange={(e) => onChangeField(field.key, e.target.value)}
              className="h-[38px] w-12 shrink-0 cursor-pointer rounded-md border border-[#232d3f] bg-[#171e2b] p-1"
            />
            <input
              type="text"
              disabled={isLocked}
              aria-label={`${field.label} hex`}
              value={String(val ?? '#64748b')}
              onChange={(e) => onChangeField(field.key, e.target.value)}
              className={`${baseInputClass} font-mono tabular-nums`}
            />
          </div>
        )}

        {field.type === 'select' && (
          <select
            id={`${inputId}-input`}
            disabled={isLocked}
            value={String(val ?? field.defaultValue)}
            onChange={(e) => onChangeField(field.key, e.target.value)}
            className={`${baseInputClass} ${isLocked ? '' : 'cursor-pointer'}`}
          >
            {field.options?.map((opt) => (
              <option key={opt.value} value={opt.value} className="bg-[#111620]">
                {opt.label}
              </option>
            ))}
          </select>
        )}

        {field.type === 'brand-select' && (
          <select
            id={`${inputId}-input`}
            disabled={isLocked}
            value={String(val ?? '')}
            onChange={(e) => onChangeField(field.key, e.target.value)}
            className={`${baseInputClass} ${isLocked ? '' : 'cursor-pointer'}`}
          >
            {!brands.includes(String(val ?? '')) && val && (
              <option value={String(val)} className="bg-[#111620]">
                {String(val)}
              </option>
            )}
            {brands.map((brand) => (
              <option key={brand} value={brand} className="bg-[#111620]">
                {brand}
              </option>
            ))}
          </select>
        )}

        {field.type === 'material-select' && (
          <select
            id={`${inputId}-input`}
            disabled={isLocked}
            value={String(val ?? '')}
            onChange={(e) => onChangeField(field.key, e.target.value)}
            className={`${baseInputClass} ${isLocked ? '' : 'cursor-pointer'}`}
          >
            {!materials.includes(String(val ?? '')) && val && (
              <option value={String(val)} className="bg-[#111620]">
                {String(val)}
              </option>
            )}
            {materials.map((mat) => (
              <option key={mat} value={mat} className="bg-[#111620]">
                {mat}
              </option>
            ))}
          </select>
        )}

        {lockedReason ? (
          <p className="text-[11px] text-[#6f7e94] leading-snug">{lockedReason}</p>
        ) : (
          field.description && (
            <p className="text-[11px] text-[#6f7e94] leading-snug">{field.description}</p>
          )
        )}
      </div>
    );
  };

  return (
    <div className="divide-y divide-[#232d3f] border-y border-[#232d3f]">
      {sections.map((section) => {
        const fields = fieldsBySection.get(section.id) || [];
        const isOpen = Boolean(openSections[section.id]);

        // Preserve order while grouping contiguous subGroups
        const groups: { title?: string; fields: FieldDefinition[] }[] = [];
        for (const f of fields) {
          const last = groups[groups.length - 1];
          if (last && last.title === f.subGroup) {
            last.fields.push(f);
          } else {
            groups.push({ title: f.subGroup, fields: [f] });
          }
        }

        return (
          <section key={section.id} className="bg-[#111620]/60">
            <button
              type="button"
              onClick={() => onToggleSection(section.id)}
              aria-expanded={isOpen}
              className="w-full flex items-center justify-between gap-4 px-5 py-4 text-left hover:bg-[#171e2b]/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-500/60 cursor-pointer"
            >
              <div className="min-w-0">
                <div className="flex items-baseline gap-2.5 flex-wrap">
                  <h3 className="text-[15px] font-semibold text-[#eef2f6]">
                    {section.label}
                  </h3>
                  <span className="text-xs text-[#6f7e94]">{section.enLabel}</span>
                </div>
                <p className="text-xs text-[#9aa6b8] mt-0.5 truncate">
                  {section.description}
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="text-xs font-mono tabular-nums text-[#6f7e94]">
                  {fields.length} pól
                </span>
                {isOpen ? (
                  <ChevronDown className="w-4 h-4 text-[#9aa6b8]" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-[#9aa6b8]" />
                )}
              </div>
            </button>

            {isOpen && (
              <div className="px-5 pb-6 pt-1 space-y-6">
                {groups.map((group, idx) => (
                  <div
                    key={group.title || `group-${idx}`}
                    className={idx > 0 ? 'pt-5 border-t border-[#232d3f]/70' : ''}
                  >
                    {group.title && (
                      <h4 className="text-xs font-semibold text-[#9aa6b8] mb-3.5">
                        {group.title}
                      </h4>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-5 gap-y-4">
                      {group.fields.map((field) => (
                        <React.Fragment key={field.key}>
                          {renderField(field)}
                          {inlineImpact && inlineImpact.sourceKey === field.key && (
                            <div className="sm:col-span-2 lg:col-span-3 rounded-lg border border-amber-500/35 overflow-hidden mt-1">
                              <DependencyImpactPanel
                                impact={inlineImpact}
                                onApplySuggestions={() => onApplySuggestions?.()}
                                onFocusField={(key) => onFocusField?.(key)}
                                onDismiss={() => onDismissImpact?.()}
                              />
                            </div>
                          )}
                          {(() => {
                            const extra = renderAfterField?.(field, values);
                            return extra ? (
                              <div className="sm:col-span-2 lg:col-span-3 mt-1">{extra}</div>
                            ) : null;
                          })()}
                        </React.Fragment>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
