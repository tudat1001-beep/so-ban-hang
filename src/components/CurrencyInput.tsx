import React from 'react';
import { X } from 'lucide-react';

interface CurrencyInputProps {
  label?: string;
  value: number;
  onChange: (val: number) => void;
  placeholder?: string;
  helperText?: string;
  className?: string;
}

export const CurrencyInput: React.FC<CurrencyInputProps> = ({
  label,
  value,
  onChange,
  placeholder = '0',
  helperText,
  className = '',
}) => {
  const displayValue = value === 0 ? '' : value.toLocaleString('vi-VN');

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const digits = e.target.value.replace(/[^\d]/g, '');
    onChange(digits ? Number(digits) : 0);
  };

  return (
    <div className={className}>
      {label && (
        <label className="mb-0.5 block text-[11px] font-medium text-slate-600">
          {label}
        </label>
      )}
      <div className="relative flex items-center">
        <input
          type="text"
          inputMode="numeric"
          value={displayValue}
          onChange={handleChange}
          placeholder={placeholder}
          className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 pr-9 text-right text-xs font-semibold tabular-nums text-slate-900 shadow-xs outline-none transition focus:border-teal-600 focus:ring-1 focus:ring-teal-600/20"
        />
        {value > 0 ? (
          <button
            type="button"
            onClick={() => onChange(0)}
            className="absolute right-5 rounded-full p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Xóa số"
          >
            <X className="h-3 w-3" />
          </button>
        ) : null}
        <span className="pointer-events-none absolute right-2 text-[10px] font-medium text-slate-400">
          đ
        </span>
      </div>
      {helperText && <p className="mt-0.5 text-[10px] text-teal-700">{helperText}</p>}
    </div>
  );
};
