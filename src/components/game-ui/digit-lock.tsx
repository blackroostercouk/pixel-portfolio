"use client";

import { useEffect, useRef, type KeyboardEvent } from "react";

/** Answers of exactly four digits are dialled on wheels instead of typed. */
export const isDigitLockAnswer = (answer: string | undefined) => /^\d{4}$/.test(answer?.trim() ?? "");

export function DigitLock({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const digits = /^\d{4}$/.test(value) ? value : "0000";

  // The wheels show 0000 before anything is turned, so that must be the value too.
  useEffect(() => {
    if (value !== digits) onChange(digits);
  }, [value, digits, onChange]);

  const set = (index: number, digit: number) =>
    onChange(digits.slice(0, index) + ((digit + 10) % 10) + digits.slice(index + 1));

  return (
    <div className="digit-lock font-pixel">
      {[...digits].map((digit, index) => (
        <DigitWheel key={index} index={index} digit={Number(digit)} onChange={(next) => set(index, next)} />
      ))}
    </div>
  );
}

function DigitWheel({ index, digit, onChange }: { index: number; digit: number; onChange: (digit: number) => void }) {
  const wheelRef = useRef<HTMLDivElement>(null);
  const turnRef = useRef<(step: number) => void>(() => {});
  useEffect(() => {
    turnRef.current = (step) => onChange(digit + step);
  });

  // Native listener: React's wheel handler cannot stop the modal scrolling.
  useEffect(() => {
    const wheel = wheelRef.current;
    if (!wheel) return;
    let travelled = 0;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      travelled += event.deltaY;
      // A trackpad sends many small deltas; turn one digit per notch's worth.
      if (Math.abs(travelled) < 40) return;
      turnRef.current(Math.sign(travelled));
      travelled = 0;
    };
    wheel.addEventListener("wheel", onWheel, { passive: false });
    return () => wheel.removeEventListener("wheel", onWheel);
  }, []);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const siblings = event.currentTarget.closest(".digit-lock")?.querySelectorAll<HTMLElement>('[role="spinbutton"]');
    if (event.key === "ArrowUp") onChange(digit + 1);
    else if (event.key === "ArrowDown") onChange(digit - 1);
    else if (event.key === "ArrowLeft") siblings?.[index - 1]?.focus();
    else if (event.key === "ArrowRight") siblings?.[index + 1]?.focus();
    else if (/^\d$/.test(event.key)) {
      onChange(Number(event.key));
      siblings?.[index + 1]?.focus();
    } else return;
    event.preventDefault();
  };

  return (
    <div className="digit-lock__column">
      <button type="button" className="digit-lock__arrow" tabIndex={-1} aria-label={`Digit ${index + 1} up`} onClick={() => onChange(digit + 1)}>
        <img src="/assets/ui/digit-arrow-up.png" alt="" />
      </button>
      <div
        ref={wheelRef}
        className="digit-lock__wheel"
        role="spinbutton"
        tabIndex={0}
        aria-label={`Digit ${index + 1}`}
        aria-valuenow={digit}
        aria-valuemin={0}
        aria-valuemax={9}
        onKeyDown={onKeyDown}
      >
        <span className="digit-lock__side" aria-hidden="true">{(digit + 9) % 10}</span>
        <span className="digit-lock__current">{digit}</span>
        <span className="digit-lock__side" aria-hidden="true">{(digit + 1) % 10}</span>
      </div>
      <button type="button" className="digit-lock__arrow" tabIndex={-1} aria-label={`Digit ${index + 1} down`} onClick={() => onChange(digit - 1)}>
        <img src="/assets/ui/digit-arrow-down.png" alt="" />
      </button>
    </div>
  );
}
