import { useState } from 'react';
import { Check, Copy } from 'lucide-react';

export default function CopyButton({
  text = '',
  label = 'Copy Result',
  copiedLabel = 'Copied!',
  variant = 'primary',
  size = 'md',
  className = '',
  disabled = false,
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!text || disabled) return;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const sizeClasses =
    size === 'sm'
      ? 'px-3 py-1.5 text-xs gap-1.5 rounded-lg'
      : 'px-4 py-2.5 text-sm gap-2 rounded-xl';

  const variantClasses =
    copied
      ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
      : variant === 'primary'
        ? 'bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-600 shadow-sm'
        : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200 shadow-xs';

  return (
    <button
      type="button"
      onClick={handleCopy}
      disabled={disabled || !text}
      className={`inline-flex items-center justify-center font-semibold border transition-all duration-150 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${sizeClasses} ${variantClasses} ${className}`}
    >
      {copied ? <Check className="w-4 h-4 shrink-0" /> : <Copy className="w-4 h-4 shrink-0" />}
      <span>{copied ? copiedLabel : label}</span>
    </button>
  );
}
