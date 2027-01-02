// SPDX-License-Identifier: MIT

import { isHopeUIError } from '@hopeui/core';
import { Button, Input, Slider } from '@hopeui/ui';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useForm } from 'react-hook-form';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { z } from 'zod';
import {
  FieldArray,
  Form,
  FormDrawer,
  FormField,
  FormWizard,
  loadZodResolver,
  useFormField,
  useZodForm,
} from '../entries/form.js';

const coercedSchema = z.object({
  projectName: z.string().min(3, 'Project name must be at least 3 characters'),
  replicas: z.coerce.number().int().min(1, 'At least 1 replica is required'),
});

const wizardSchema = z.object({
  organization: z.string().min(2, 'Organization is required'),
  region: z.string().min(2, 'Region is required'),
});

const arraySchema = z.object({
  tags: z.array(
    z.object({
      value: z.string().min(1, 'Tag cannot be empty'),
    }),
  ),
});

describe('@hopeui/shell/form components and hooks', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.doUnmock('@hookform/resolvers/zod');
  });

  describe('useZodForm, Form, FormField, and useFormField', () => {
    it('coerces Zod v4 input/output types, binds ARIA ids, shows error summary, guards unsaved changes, and passes axe', async () => {
      const user = userEvent.setup();
      const onValidSubmit = vi.fn();
      const onInvalidSubmit = vi.fn();
      const observedFieldIds: string[] = [];

      function FieldMetaInspector() {
        const meta = useFormField();
        observedFieldIds.push(meta.controlId);
        return <span data-testid="field-meta">{meta.name}</span>;
      }

      function DemoForm() {
        const form = useZodForm({
          schema: coercedSchema,
          defaultValues: {
            projectName: '',
            replicas: '0',
          },
        });

        return (
          <Form
            form={form}
            onValidSubmit={onValidSubmit}
            onInvalidSubmit={onInvalidSubmit}
            showErrorSummary
            warnOnUnsavedChanges
          >
            <FormField
              name="projectName"
              label="Project Name"
              description="Lowercase project identifier."
              required
            >
              {(field) => (
                <>
                  <Input
                    {...field}
                    value={String(field.value ?? '')}
                    onChange={(event) => field.onChange(event.target.value)}
                  />
                  <FieldMetaInspector />
                </>
              )}
            </FormField>

            <FormField name="replicas" label="Replicas" required>
              {(field) => (
                <Input
                  {...field}
                  value={String(field.value ?? '')}
                  onChange={(event) => field.onChange(event.target.value)}
                />
              )}
            </FormField>

            <Button type="submit">Save Project</Button>
          </Form>
        );
      }

      const { container } = render(<DemoForm />);
      expect(await axe(container)).toHaveNoViolations();
      expect(screen.getByTestId('field-meta')).toHaveTextContent('projectName');
      expect(observedFieldIds.length).toBeGreaterThan(0);

      // Submit invalid values -> inline errors + top summary alert + aria-invalid/describedby
      await user.click(screen.getByRole('button', { name: 'Save Project' }));

      await waitFor(() => {
        expect(onInvalidSubmit).toHaveBeenCalledTimes(1);
        expect(
          screen.getByText('Please resolve 2 validation errors before continuing.'),
        ).toBeInTheDocument();
      });

      const nameInput = screen.getByLabelText(/Project Name/);
      expect(nameInput).toHaveAttribute('aria-invalid', 'true');
      expect(nameInput.getAttribute('aria-describedby')).toContain('-description');
      expect(nameInput.getAttribute('aria-describedby')).toContain('-error');
      expect(screen.getByText('Project name must be at least 3 characters')).toBeInTheDocument();

      // Fix values -> unsaved changes guard activates while dirty -> valid submit coerces replicas to number
      await user.type(nameInput, 'hope-prod');
      const replicasInput = screen.getByLabelText(/Replicas/);
      await user.clear(replicasInput);
      await user.type(replicasInput, '4');

      const unloadEvent = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(unloadEvent);
      expect(unloadEvent.defaultPrevented).toBe(true);

      await user.click(screen.getByRole('button', { name: 'Save Project' }));

      await waitFor(() => {
        expect(onValidSubmit).toHaveBeenCalledTimes(1);
      });
      const submittedData = onValidSubmit.mock.calls[0]?.[0];
      expect(submittedData).toEqual({ projectName: 'hope-prod', replicas: 4 });
      expect(typeof submittedData.replicas).toBe('number');
    });

    it('throws HUI-SHELL-FORM-001 when FormField, FieldArray, or useFormField are used outside Form/FormField', () => {
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);

      expect(() => {
        render(<FormField name="orphan">{(field) => <Input {...field} value="" />}</FormField>);
      }).toThrow(/HUI-SHELL-FORM-001/);

      expect(() => {
        render(
          <FieldArray
            name="items"
            createDefaultItem={() => ({ value: '' })}
            renderItem={() => <div />}
          />,
        );
      }).toThrow(/HUI-SHELL-FORM-001/);

      function OrphanHook() {
        useFormField();
        return null;
      }
      expect(() => render(<OrphanHook />)).toThrow(/HUI-SHELL-FORM-001/);

      // Inside <Form> but outside <FormField>
      function OutsideFieldHook() {
        const form = useZodForm({
          schema: wizardSchema,
          defaultValues: { organization: '', region: '' },
        });
        return (
          <Form form={form} onValidSubmit={vi.fn()}>
            <OrphanHook />
          </Form>
        );
      }
      expect(() => render(<OutsideFieldHook />)).toThrow(/HUI-SHELL-FORM-001/);

      consoleErrorSpy.mockRestore();
    });

    it('loads zodResolver dynamically and throws HUI-SHELL-FORM-001 when peer import fails', async () => {
      const resolverFactory = await loadZodResolver();
      expect(typeof resolverFactory).toBe('function');

      vi.resetModules();
      vi.doMock('@hookform/resolvers/zod', () => ({}));
      const freshMod = await import('../form/use-zod-form.js');
      let caught: unknown;
      try {
        await freshMod.loadZodResolver();
      } catch (error) {
        caught = error;
      }
      expect(isHopeUIError(caught, 'HUI-SHELL-FORM-001')).toBe(true);
    });
  });

  describe('FieldArray', () => {
    it('supports adding, reordering, removing items with min/max bounds and passes axe', async () => {
      const user = userEvent.setup();
      const onSubmit = vi.fn();

      function ArrayForm() {
        const form = useZodForm({
          schema: arraySchema,
          defaultValues: { tags: [{ value: 'alpha' }] },
        });

        return (
          <Form form={form} onValidSubmit={onSubmit}>
            <FieldArray
              name="tags"
              label="Environment Tags"
              description="Manage deployment tags."
              minItems={1}
              maxItems={3}
              createDefaultItem={() => ({ value: '' })}
              renderItem={(_item, index) => (
                <FormField name={`tags.${index}.value`} label={`Tag ${index + 1}`}>
                  {(field) => (
                    <Input
                      {...field}
                      value={String(field.value ?? '')}
                      onChange={(event) => field.onChange(event.target.value)}
                    />
                  )}
                </FormField>
              )}
            />
            <Button type="submit">Submit Tags</Button>
          </Form>
        );
      }

      const { container } = render(<ArrayForm />);
      expect(await axe(container)).toHaveNoViolations();

      // Single item cannot be removed because minItems=1
      expect(screen.getByRole('button', { name: 'Remove item' })).toBeDisabled();

      // Add second item
      await user.click(screen.getByRole('button', { name: 'Add item' }));
      const secondInput = screen.getByLabelText('Tag 2');
      await user.type(secondInput, 'beta');

      // Move second item up
      const moveUpButtons = screen.getAllByRole('button', { name: 'Move item up' });
      expect(moveUpButtons[0]).toBeDisabled();
      await user.click(moveUpButtons[1]!);

      expect(screen.getByLabelText('Tag 1')).toHaveValue('beta');
      expect(screen.getByLabelText('Tag 2')).toHaveValue('alpha');

      // Move first item back down
      const moveDownButtons = screen.getAllByRole('button', { name: 'Move item down' });
      await user.click(moveDownButtons[0]!);
      expect(screen.getByLabelText('Tag 1')).toHaveValue('alpha');

      // Remove second item
      const removeButtons = screen.getAllByRole('button', { name: 'Remove item' });
      await user.click(removeButtons[1]!);
      expect(screen.queryByLabelText('Tag 2')).not.toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Submit Tags' }));
      await waitFor(() => {
        expect(onSubmit).toHaveBeenCalledTimes(1);
      });
      expect(onSubmit.mock.calls[0]?.[0]).toEqual({ tags: [{ value: 'alpha' }] });
    });
  });

  describe('FormWizard', () => {
    it('validates step fields before advancing, marks aria-current="step", submits on finish, and passes axe', async () => {
      const user = userEvent.setup();
      const onValidSubmit = vi.fn();

      function WizardDemo() {
        const form = useZodForm({
          schema: wizardSchema,
          defaultValues: { organization: '', region: '' },
        });

        return (
          <FormWizard
            form={form}
            onValidSubmit={onValidSubmit}
            steps={[
              {
                id: 'org',
                title: 'Organization',
                description: 'Identify your tenant organization.',
                fields: ['organization'],
                content: (
                  <FormField name="organization" label="Organization" required>
                    {(field) => (
                      <Input
                        {...field}
                        value={String(field.value ?? '')}
                        onChange={(event) => field.onChange(event.target.value)}
                      />
                    )}
                  </FormField>
                ),
              },
              {
                id: 'region',
                title: 'Region',
                fields: ['region'],
                content: (
                  <FormField name="region" label="Region" required>
                    {(field) => (
                      <Input
                        {...field}
                        value={String(field.value ?? '')}
                        onChange={(event) => field.onChange(event.target.value)}
                      />
                    )}
                  </FormField>
                ),
              },
            ]}
          />
        );
      }

      const { container } = render(<WizardDemo />);
      expect(screen.getByText('Step 1 of 2')).toBeInTheDocument();
      const stepItems = container.querySelectorAll('ol li');
      expect(stepItems[0]).toHaveAttribute('aria-current', 'step');
      expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
      expect(await axe(container)).toHaveNoViolations();

      // Clicking Next while step 1 is invalid blocks transition
      await user.click(screen.getByRole('button', { name: 'Next' }));
      await waitFor(() => {
        expect(screen.getByText('Organization is required')).toBeInTheDocument();
      });
      expect(screen.getByText('Step 1 of 2')).toBeInTheDocument();

      // Fill step 1 and advance
      await user.type(screen.getByLabelText(/Organization/), 'HopeAI');
      await user.click(screen.getByRole('button', { name: 'Next' }));

      await waitFor(() => {
        expect(screen.getByText('Step 2 of 2')).toBeInTheDocument();
      });
      expect(container.querySelectorAll('ol li')[1]).toHaveAttribute('aria-current', 'step');

      // Go back and forward again
      await user.click(screen.getByRole('button', { name: 'Previous' }));
      expect(screen.getByText('Step 1 of 2')).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Next' }));
      await waitFor(() => {
        expect(screen.getByText('Step 2 of 2')).toBeInTheDocument();
      });

      // Fill step 2 and Finish
      await user.type(screen.getByLabelText(/Region/), 'ap-northeast-1');
      await user.click(screen.getByRole('button', { name: 'Finish' }));

      await waitFor(() => {
        expect(onValidSubmit).toHaveBeenCalledTimes(1);
      });
      expect(onValidSubmit.mock.calls[0]?.[0]).toEqual({
        organization: 'HopeAI',
        region: 'ap-northeast-1',
      });
    });

    it('advances non-last step on Enter instead of submitting and allows fields: [] informational steps', async () => {
      const user = userEvent.setup();
      const onValidSubmit = vi.fn();

      function MultiStepWithIntro() {
        const form = useZodForm({
          schema: wizardSchema,
          defaultValues: { organization: '', region: '' },
        });

        return (
          <FormWizard
            form={form}
            onValidSubmit={onValidSubmit}
            steps={[
              {
                id: 'intro',
                title: 'Overview',
                fields: [],
                content: <p>Review prerequisites before entering details.</p>,
              },
              {
                id: 'org',
                title: 'Organization',
                fields: ['organization'],
                content: (
                  <FormField name="organization" label="Organization" required>
                    {(field) => (
                      <Input
                        {...field}
                        value={String(field.value ?? '')}
                        onChange={(event) => field.onChange(event.target.value)}
                      />
                    )}
                  </FormField>
                ),
              },
              {
                id: 'region',
                title: 'Region',
                fields: ['region'],
                content: (
                  <FormField name="region" label="Region" required>
                    {(field) => (
                      <Input
                        {...field}
                        value={String(field.value ?? '')}
                        onChange={(event) => field.onChange(event.target.value)}
                      />
                    )}
                  </FormField>
                ),
              },
            ]}
          />
        );
      }

      render(<MultiStepWithIntro />);
      expect(screen.getByText('Step 1 of 3')).toBeInTheDocument();

      // Informational step with fields: [] advances without triggering validation on later steps
      await user.click(screen.getByRole('button', { name: 'Next' }));
      await waitFor(() => {
        expect(screen.getByText('Step 2 of 3')).toBeInTheDocument();
      });

      // Pressing Enter inside step 2 input advances to step 3 instead of submitting the entire form
      const orgInput = screen.getByLabelText(/Organization/);
      await user.type(orgInput, 'HopeAI{Enter}');
      await waitFor(() => {
        expect(screen.getByText('Step 3 of 3')).toBeInTheDocument();
      });
      expect(onValidSubmit).not.toHaveBeenCalled();

      // Pressing Enter on the final step submits normally
      const regionInput = screen.getByLabelText(/Region/);
      await user.type(regionInput, 'eu-west-1{Enter}');
      await waitFor(() => {
        expect(onValidSubmit).toHaveBeenCalledTimes(1);
      });
      expect(onValidSubmit.mock.calls[0]?.[0]).toEqual({
        organization: 'HopeAI',
        region: 'eu-west-1',
      });
    });
  });

  describe('FormDrawer', () => {
    it('renders slide-over drawer form with reset, cancel, and closeOnSubmitSuccess and passes axe', async () => {
      const user = userEvent.setup();
      const onOpenChange = vi.fn();
      const onValidSubmit = vi.fn();

      function DrawerDemo() {
        const form = useZodForm({
          schema: wizardSchema,
          defaultValues: { organization: 'Initial', region: 'us-east-1' },
        });

        return (
          <FormDrawer
            open
            onOpenChange={onOpenChange}
            title="Create Workspace"
            description="Configure workspace metadata."
            form={form}
            onValidSubmit={onValidSubmit}
            showReset
            closeOnSubmitSuccess
          >
            <FormField name="organization" label="Organization">
              {(field) => (
                <Input
                  {...field}
                  value={String(field.value ?? '')}
                  onChange={(event) => field.onChange(event.target.value)}
                />
              )}
            </FormField>
            <FormField name="region" label="Region">
              {(field) => (
                <Input
                  {...field}
                  value={String(field.value ?? '')}
                  onChange={(event) => field.onChange(event.target.value)}
                />
              )}
            </FormField>
          </FormDrawer>
        );
      }

      render(<DrawerDemo />);
      const dialog = await screen.findByRole('dialog');
      expect(await axe(dialog)).toHaveNoViolations();

      const orgInput = screen.getByLabelText('Organization');
      await user.clear(orgInput);
      await user.type(orgInput, 'Changed');
      expect(orgInput).toHaveValue('Changed');

      await user.click(screen.getByRole('button', { name: 'Reset' }));
      expect(orgInput).toHaveValue('Initial');

      await user.click(screen.getByRole('button', { name: 'Submit' }));
      await waitFor(() => {
        expect(onValidSubmit).toHaveBeenCalledTimes(1);
        expect(onOpenChange).toHaveBeenCalledWith(false);
      });
    });

    it('counts array .root errors in Form summary, avoids dangling aria-describedby on empty error message, and wires labelId/aria-labelledby for Slider', async () => {
      const user = userEvent.setup();
      const arraySchema = z.object({
        tags: z.array(z.string()).min(1, 'At least one tag required'),
        quota: z.number(),
        note: z.string(),
      });

      function LabelProbe() {
        const ctx = useFormField();
        return <span data-testid="label-id-probe">{ctx.labelId}</span>;
      }

      function Harness() {
        const form = useZodForm({
          schema: arraySchema,
          defaultValues: { tags: [], quota: 40, note: '' },
        });
        return (
          <Form form={form} onValidSubmit={vi.fn()} showErrorSummary>
            <FormField name="quota" label="Quota limit">
              {(field) => (
                <>
                  <Slider
                    id={field.id}
                    name={field.name}
                    aria-labelledby={field['aria-labelledby']}
                    aria-describedby={field['aria-describedby']}
                    aria-invalid={field['aria-invalid']}
                    value={field.value}
                    onValueChange={(next) =>
                      field.onChange(Array.isArray(next) ? (next[0] ?? 0) : next)
                    }
                  />
                  <LabelProbe />
                </>
              )}
            </FormField>
            <FormField name="note" label="Note">
              {(field) => <Input {...field} />}
            </FormField>
            <Button
              type="button"
              onClick={() => {
                form.setError('note', { type: 'manual', message: '   ' });
                form.setError('tags.root' as unknown as 'tags', {
                  type: 'too_small',
                  message: 'Need at least 1 tag',
                });
              }}
            >
              Trigger Edge Errors
            </Button>
            <Button type="submit">Submit</Button>
          </Form>
        );
      }

      const { container } = render(<Harness />);
      const sliderInput = screen.getByRole('slider', { name: 'Quota limit' });
      expect(sliderInput).toHaveAttribute('type', 'range');
      const labelId = screen.getByTestId('label-id-probe').textContent ?? '';
      expect(labelId).toBeTruthy();
      expect(container.querySelector(`#${CSS.escape(labelId)}`)).toBeInTheDocument();
      expect(
        container.querySelector(`label[for="${CSS.escape(sliderInput.id)}"]`),
      ).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Trigger Edge Errors' }));

      // Whitespace-only error message must NOT leave a dangling aria-describedby
      const noteInput = screen.getByLabelText('Note');
      expect(noteInput).toHaveAttribute('aria-invalid', 'true');
      expect(noteInput).not.toHaveAttribute('aria-describedby');

      // Array .root error is counted in Form error summary (1 for note + 1 for tags.root = 2)
      expect(screen.getByText(/2/)).toBeInTheDocument();
      expect(await axe(container)).toHaveNoViolations();
    });

    it('counts real Array errors including item errors, array .root, and direct array message/type', async () => {
      const user = userEvent.setup();
      function ArrayErrorsHarness() {
        const form = useForm<{ tags: string[] }>({
          defaultValues: { tags: [''] },
          resolver: async () => {
            const arrErr = Object.assign([{ type: 'min', message: 'Item 0 too short' }], {
              type: 'too_small',
              message: 'Direct array message',
              root: { type: 'custom', message: 'Array root message' },
            });
            return {
              values: {},
              errors: { tags: arrErr as unknown as { type: string; message: string } },
            };
          },
        });
        return (
          <Form form={form} showErrorSummary onValidSubmit={() => {}}>
            <Button type="submit">Validate Array</Button>
          </Form>
        );
      }

      render(<ArrayErrorsHarness />);
      await user.click(screen.getByRole('button', { name: 'Validate Array' }));
      // 1 direct array message/type + 1 item[0] error + 1 array .root error = 3
      expect(screen.getByRole('alert')).toHaveTextContent(/3/);
    });
  });
});
