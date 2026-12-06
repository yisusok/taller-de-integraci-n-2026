import { useState } from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import type { Categoria, Producto } from '../src/components/Catalog/api';
import { CatalogDrawer } from '../src/components/Storefront/drawer/CatalogDrawer';

const sampleCategories: Categoria[] = [
  {
    id: 'cat-1',
    nombre: 'Calzado Urbano',
    descripcion: null,
    activa: true,
    productos_count: 5,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'cat-2',
    nombre: 'Botines',
    descripcion: null,
    activa: true,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
  },
];

const sampleProducts: Producto[] = [
  {
    id: 'p1',
    sku: 'NK-RUN-1',
    nombre: 'Nike Air Zoom',
    descripcion: null,
    marca: 'Nike',
    precio: 120000,
    garantia: null,
    uso_recomendado: 'Running',
    etiquetas: ['running'],
    imagen_url: null,
    categoria_id: 'cat-1',
    variantes: [],
    stock_total: 4,
    created_at: '2026-01-01T00:00:00.000Z',
  },
];

function DrawerHarness({
  initialOpen = false,
  categories = sampleCategories,
  products = sampleProducts,
}: {
  initialOpen?: boolean;
  categories?: Categoria[];
  products?: Producto[];
}) {
  const [open, setOpen] = useState(initialOpen);
  return (
    <div>
      <button type="button" onClick={() => setOpen(true)}>
        Abrir catálogo
      </button>
      <CatalogDrawer
        open={open}
        onClose={() => setOpen(false)}
        activeUser={null}
        categories={categories}
        products={products}
        favoritesCount={3}
        onSelectCategory={vi.fn()}
        onSelectDiscipline={vi.fn()}
        onOpenCatalog={vi.fn()}
        onOpenCombos={vi.fn()}
        onOpenFavorites={vi.fn()}
        onNavigate={vi.fn()}
        onOpenBackoffice={vi.fn()}
        onLogout={vi.fn()}
      />
    </div>
  );
}

describe('CatalogDrawer', () => {
  afterEach(() => {
    cleanup();
    document.body.style.overflow = '';
  });

  it('abre con role=dialog, enfoca el botón cerrar, bloquea scroll y restaura foco al cerrar con Esc o X', () => {
    render(<DrawerHarness />);
    const trigger = screen.getByRole('button', { name: 'Abrir catálogo' });
    trigger.focus();

    fireEvent.click(trigger);

    const dialog = screen.getByRole('dialog');
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    const labelledId = dialog.getAttribute('aria-labelledby');
    expect(labelledId).toBeTruthy();
    expect(document.getElementById(labelledId!)?.textContent).toBe('CATÁLOGO');

    const closeBtn = screen.getByRole('button', { name: 'Cerrar menú' });
    expect(document.activeElement).toBe(closeBtn);
    expect(document.body.style.overflow).toBe('hidden');

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.body.style.overflow).toBe('');
    expect(document.activeElement).toBe(trigger);

    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar menú' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it('cierra al hacer clic en el overlay pero no al hacer clic dentro del diálogo', () => {
    render(<DrawerHarness initialOpen />);
    const dialog = screen.getByRole('dialog');
    fireEvent.click(dialog);
    expect(screen.getByRole('dialog')).toBeTruthy();

    const backdrop = dialog.parentElement!;
    fireEvent.click(backdrop);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('atrapa el foco dentro del drawer al navegar con Tab y Shift+Tab', () => {
    render(<DrawerHarness initialOpen />);
    const dialog = screen.getByRole('dialog');
    const buttons = Array.from(dialog.querySelectorAll('button'));
    const first = buttons[0];
    const last = buttons[buttons.length - 1];

    expect(document.activeElement).toBe(first);

    fireEvent.keyDown(window, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(last);

    fireEvent.keyDown(window, { key: 'Tab' });
    expect(document.activeElement).toBe(first);
  });

  it('muestra links principales sin badge inventado, contadores reales y categorías de API', () => {
    render(
      <CatalogDrawer
        open
        onClose={vi.fn()}
        activeUser={null}
        categories={sampleCategories}
        products={sampleProducts}
        favoritesCount={2}
        onSelectCategory={vi.fn()}
        onSelectDiscipline={vi.fn()}
        onOpenCatalog={vi.fn()}
        onOpenCombos={vi.fn()}
        onOpenFavorites={vi.fn()}
        onNavigate={vi.fn()}
        onOpenBackoffice={vi.fn()}
        onLogout={vi.fn()}
      />,
    );

    const verTodo = screen.getByRole('button', { name: 'VER TODO' });
    expect(verTodo.className).toContain('is-accent');

    const combos = screen.getByRole('button', { name: 'COMBOS Y PROMOCIONES' });
    expect(combos.textContent).toBe('COMBOS Y PROMOCIONES');

    expect(screen.getByRole('button', { name: /Running\s*1/ })).toBeTruthy();
    const futbol = screen.getByRole('button', { name: 'Fútbol' });
    expect(futbol.textContent).toBe('Fútbol');

    expect(
      screen.getByRole('button', { name: /Calzado Urbano\s*5/ }),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Botines' })).toBeTruthy();

    expect(
      screen.getByRole('button', { name: 'Favoritos · 2' }),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Ingresar' })).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Crear cuenta' }),
    ).toBeTruthy();
  });

  it('muestra nombre de usuario y oculta Crear cuenta cuando hay sesión iniciada', () => {
    render(
      <CatalogDrawer
        open
        onClose={vi.fn()}
        activeUser={{
          id: 'u-1',
          nombre: 'Lucía Pérez',
          email: 'lucia@example.com',
          rol: 'cliente',
        }}
        categories={[]}
        products={[]}
        favoritesCount={4}
        onSelectCategory={vi.fn()}
        onSelectDiscipline={vi.fn()}
        onOpenCatalog={vi.fn()}
        onOpenCombos={vi.fn()}
        onOpenFavorites={vi.fn()}
        onNavigate={vi.fn()}
        onOpenBackoffice={vi.fn()}
        onLogout={vi.fn()}
      />,
    );

    expect(screen.getByRole('button', { name: 'Lucía' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Ingresar' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Crear cuenta' })).toBeNull();
    expect(
      screen.queryByRole('button', { name: 'Panel administrativo' }),
    ).toBeNull();
  });
});
