import { useEffect, useState } from 'react';

// Inputs that bring up the on-screen keyboard (not checkboxes, buttons, ranges…).
const NO_KEYBOARD = new Set([
  'button',
  'checkbox',
  'color',
  'file',
  'hidden',
  'image',
  'radio',
  'range',
  'reset',
  'submit',
]);

const RECHECK_MS = 500;

function isTextField(element: Element | null): boolean {
  if (element instanceof HTMLTextAreaElement) return true;
  if (element instanceof HTMLInputElement) return !NO_KEYBOARD.has(element.type);
  return element instanceof HTMLElement && element.isContentEditable;
}

/** Whether a text field has focus, i.e. a phone's keyboard is probably up. */
export function useTyping(): boolean {
  const [typing, setTyping] = useState(() => isTextField(document.activeElement));
  useEffect(() => {
    const onFocusIn = (event: FocusEvent) => setTyping(isTextField(event.target as Element));
    // relatedTarget is where focus goes next (null when nowhere).
    const onFocusOut = (event: FocusEvent) =>
      setTyping(isTextField(event.relatedTarget as Element | null));
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    return () => {
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
    };
  }, []);

  // Safari fires no focusout when the focused field is removed (a form that
  // closes on submit), so while typing, focus is also checked directly.
  useEffect(() => {
    if (!typing) return;
    const poll = setInterval(() => {
      if (!isTextField(document.activeElement)) setTyping(false);
    }, RECHECK_MS);
    return () => clearInterval(poll);
  }, [typing]);

  return typing;
}
