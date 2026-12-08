import { useEffect } from 'react';

export type SectionId =
  | 'today'
  | 'clients'
  | 'calendar'
  | 'money'
  | 'time'
  | 'techniques'
  | 'diary'
  | 'home'
  | 'settings'
  | 'admin';

/** Tints every surface with the section colour (styles.css: html[data-section]). */
export function applySection(section: SectionId | undefined): void {
  const root = document.documentElement;
  if (!section) {
    root.removeAttribute('data-section');
    root.style.removeProperty('--section');
    return;
  }
  root.dataset.section = section;
  root.style.setProperty('--section', `var(--section-${section})`);
}

export function useSection(section: SectionId | undefined): void {
  useEffect(() => applySection(section), [section]);
}
