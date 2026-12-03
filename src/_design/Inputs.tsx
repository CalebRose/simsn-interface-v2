import React, { ChangeEvent } from "react";

interface ToggleSwitchProps {
  // The current boolean state of the switch.
  checked: boolean;
  // Callback to toggle the switch state.
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  "aria-label"?: string;
  // Optional extra classes for the overall container.
  className?: string;
  // Optional extra classes for the switch track.
  trackClassName?: string;
  // Optional extra classes for the switch knob.
  knobClassName?: string;
}

export const ToggleSwitch: React.FC<ToggleSwitchProps> = ({
  checked,
  onChange,
  disabled = false,
  "aria-label": ariaLabel,
  className = "",
  trackClassName = "",
  knobClassName = "",
}) => {
  return (
    <div
      className={`relative inline-block w-12 h-6 ${className}`}
    >
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        disabled={disabled}
        aria-label={ariaLabel}
        className="peer absolute inset-0 z-10 m-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
      />
      <span
        className={`pointer-events-none absolute top-0 left-0 right-0 bottom-0 rounded-full transition-colors duration-300 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-blue-500 peer-disabled:opacity-50 ${
          checked ? "bg-blue-500" : "bg-gray-300"
        } ${trackClassName}`}
      ></span>
      <span
        className={`pointer-events-none absolute left-1 top-1 w-4 h-4 rounded-full bg-white transition-transform duration-300 transform peer-disabled:opacity-50 ${
          checked ? "translate-x-6" : "translate-x-0"
        } ${knobClassName}`}
      ></span>
    </div>
  );
};

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  textColor?: string;
  classes?: string;
  gameplan?: boolean;
  showLabel?: boolean;
}

export const Input: React.FC<InputProps> = ({
  label,
  error,
  classes,
  gameplan,
  showLabel = true,
  ...props
}) => {
  return (
    <div
      className={`grid ${showLabel ? "grid-cols-2" : "grid-cols-1"} items-center gap-x-2`}
    >
      {label && showLabel && (
        <label className="text-sm font-medium text-end text-white mb-1 whitespace-nowrap">
          {label}
        </label>
      )}
      <input
        {...props}
        className={`
          grow min-w-20 px-4 py-2 border rounded-lg focus:outline-hidden 
          focus:ring-2 focus:ring-blue-500 focus:border-blue-500 
          text-base
          placeholder-gray-400 bg-black text-white border-gray-500
          transition-all duration-200
          ${error ? "border-red-500 focus:ring-red-500" : "border-gray-300"} 
          ${classes || ""}
        `}
      />
      {error && <p className="text-red-500 text-sm mt-1">{error}</p>}
    </div>
  );
};
