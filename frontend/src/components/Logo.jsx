import React from "react";

export default function Logo({ size = 30 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <path d="M4 6 L16 27 L28 6" fill="none" stroke="#F2B705" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="16" cy="27" r="2.4" fill="#F2B705" />
    </svg>
  );
}
