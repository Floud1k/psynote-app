import { describe, expect, it } from 'vitest';
import { activeItem, visibleMenu } from './menu';

describe('menu', () => {
  it('shows "Дом" only in home mode', () => {
    expect(
      visibleMenu({ role: 'user', homeMode: false, impersonating: false }).app.map((i) => i.key),
    ).not.toContain('home');
    expect(
      visibleMenu({ role: 'user', homeMode: true, impersonating: false }).app.map((i) => i.key),
    ).toContain('home');
  });
  it('shows admin items only to admins who are not impersonating', () => {
    expect(visibleMenu({ role: 'user', homeMode: false, impersonating: false }).admin).toEqual([]);
    expect(visibleMenu({ role: 'admin', homeMode: false, impersonating: false }).admin).toHaveLength(5);
    expect(visibleMenu({ role: 'admin', homeMode: false, impersonating: true }).admin).toEqual([]);
  });
  it('finds the active item by path prefix', () => {
    const { app, admin } = visibleMenu({ role: 'admin', homeMode: true, impersonating: false });
    const all = [...app, ...admin];
    expect(activeItem('/clients/123/history', all)?.key).toBe('clients');
    expect(activeItem('/admin/catalog/modalities', all)?.key).toBe('admin-catalog');
    expect(activeItem('/clientsx', all)).toBeUndefined();
  });
});
