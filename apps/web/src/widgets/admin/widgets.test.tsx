import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ConfirmDialog } from './ConfirmDialog';
import { ChipsInput, TagsEditor } from './editors';

describe('ConfirmDialog', () => {
  it('enables the action only after the email is typed', async () => {
    const onConfirm = vi.fn();
    render(
      <ConfirmDialog
        open
        onOpenChange={() => undefined}
        title="Удалить?"
        typeToConfirm="a@b.by"
        onConfirm={onConfirm}
        confirmLabel="Удалить"
      />,
    );
    const btn = screen.getByRole('button', { name: 'Удалить' });
    expect(btn).toBeDisabled();
    await userEvent.type(screen.getByLabelText(/для подтверждения/), 'A@B.BY');
    expect(btn).toBeEnabled();
    await userEvent.click(btn);
    expect(onConfirm).toHaveBeenCalledWith('A@B.BY');
  });
});

describe('editors', () => {
  it('adds chips on Enter and removes them', async () => {
    function Host() {
      const [v, setV] = useState<string[]>(['кпт']);
      return <ChipsInput label="Псевдонимы" value={v} onChange={setV} />;
    }
    render(<Host />);
    await userEvent.type(screen.getByLabelText('Псевдонимы'), 'когнитивн{Enter}');
    expect(screen.getByText('когнитивн')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Убрать кпт' }));
    expect(screen.queryByText('кпт')).not.toBeInTheDocument();
  });

  it('removes a tag', async () => {
    const onChange = vi.fn();
    render(
      <TagsEditor
        value={{ panic: 3 }}
        onChange={onChange}
        concepts={[
          { id: 'panic', label: 'паника' },
          { id: 'sleep', label: 'сон' },
        ]}
      />,
    );
    expect(screen.getByText('паника')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Убрать паника' }));
    expect(onChange).toHaveBeenCalledWith({});
  });
});
