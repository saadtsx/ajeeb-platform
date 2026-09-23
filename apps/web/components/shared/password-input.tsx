"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

type PasswordInputProps = React.InputHTMLAttributes<HTMLInputElement> & {
  inputClassName?: string;
};

function EyeIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M2.5 12.5s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5-9.5-6.5-9.5-6.5Z" />
      <circle cx="12" cy="12.5" r="2.8" />
    </svg>
  );
}

function EyeOffIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M3 3l18 18" />
      <path d="M10.7 10.7a2.8 2.8 0 0 0 3.9 3.9" />
      <path d="M6.7 6.9C4.6 8.4 3.1 10.4 2.5 12.5c0 0 3.5 6.5 9.5 6.5 1.6 0 3.1-.4 4.4-1.1" />
      <path d="M14.8 14.3c-.7.7-1.7 1.2-2.8 1.2-2.2 0-4-1.8-4-4 0-1.1.5-2.1 1.2-2.8" />
      <path d="M17.3 9.8C18.6 10.5 19.7 11.5 21.5 12.5c0 0-3.5 6.5-9.5 6.5-.9 0-1.7-.1-2.5-.3" />
    </svg>
  );
}

export function PasswordInput({
  className,
  inputClassName,
  ...props
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false);

  return (
    <div className={cn("relative", className)}>
      <input
        {...props}
        type={visible ? "text" : "password"}
        className={cn("pe-11", inputClassName)}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        className="absolute end-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-ajeeb-muted transition-colors hover:text-ajeeb focus:outline-none focus-visible:ring-2 focus-visible:ring-ajeeb/30"
        aria-label={visible ? "Hide password" : "Show password"}
      >
        {visible ? (
          <EyeOffIcon className="h-5 w-5" />
        ) : (
          <EyeIcon className="h-5 w-5" />
        )}
      </button>
    </div>
  );
}
