"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import clsx from "clsx";
import { Button } from "@/components/ui";
import type { ActionResult } from "@/lib/types";

/* -------------------------------------------------------------------------- */
/* Field specs                                                                */
/*                                                                            */
/* Specs are plain data so a server component can declare a form and hand it  */
/* across the boundary along with the server action that receives it.         */
/* -------------------------------------------------------------------------- */

export type SelectOption = { value: string; label: string };

export type Field =
  | {
      kind: "text" | "number" | "date" | "email" | "textarea";
      name: string;
      label: string;
      required?: boolean;
      placeholder?: string;
      help?: string;
      defaultValue?: string | number | null;
      min?: number;
      max?: number;
      step?: number;
      width?: "full" | "half";
    }
  | {
      kind: "select";
      name: string;
      label: string;
      options: SelectOption[];
      required?: boolean;
      help?: string;
      placeholder?: string;
      defaultValue?: string | null;
      width?: "full" | "half";
    }
  | {
      kind: "checkbox";
      name: string;
      label: string;
      help?: string;
      defaultChecked?: boolean;
      width?: "full" | "half";
    };

export type ServerAction = (
  prevState: ActionResult,
  formData: FormData,
) => Promise<ActionResult>;

/* -------------------------------------------------------------------------- */
/* Primitives                                                                 */
/* -------------------------------------------------------------------------- */

function FieldControl({ field }: { field: Field }) {
  const id = useId();

  if (field.kind === "checkbox") {
    return (
      <div className="flex items-start gap-2.5 pt-1">
        <input
          id={id}
          name={field.name}
          type="checkbox"
          defaultChecked={field.defaultChecked}
          className="mt-0.5 h-4 w-4 rounded border-paper-line text-accent focus:ring-accent"
        />
        <div>
          <label htmlFor={id} className="text-sm text-ink">
            {field.label}
          </label>
          {field.help ? (
            <p className="text-xs text-ink-muted">{field.help}</p>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div>
      <label htmlFor={id} className="field-label">
        {field.label}
        {field.required ? <span className="ml-0.5 text-negative">*</span> : null}
      </label>
      <div className="mt-1.5">
        {field.kind === "select" ? (
          <select
            id={id}
            name={field.name}
            required={field.required}
            defaultValue={field.defaultValue ?? ""}
            className="field-input"
          >
            <option value="">{field.placeholder ?? "— none —"}</option>
            {field.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        ) : field.kind === "textarea" ? (
          <textarea
            id={id}
            name={field.name}
            required={field.required}
            placeholder={field.placeholder}
            defaultValue={field.defaultValue ?? ""}
            rows={3}
            className="field-input"
          />
        ) : (
          <input
            id={id}
            name={field.name}
            type={field.kind}
            required={field.required}
            placeholder={field.placeholder}
            defaultValue={field.defaultValue ?? ""}
            min={field.min}
            max={field.max}
            step={field.step}
            className="field-input"
          />
        )}
      </div>
      {field.help ? <p className="mt-1 text-xs text-ink-muted">{field.help}</p> : null}
    </div>
  );
}

function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending}>
      {pending ? "Saving…" : label}
    </Button>
  );
}

/* -------------------------------------------------------------------------- */
/* Entity form                                                                */
/* -------------------------------------------------------------------------- */

export function EntityForm({
  action,
  fields,
  hidden,
  submitLabel = "Save",
  onSuccess,
  onCancel,
  resetOnSuccess = false,
}: {
  action: ServerAction;
  fields: Field[];
  hidden?: Record<string, string>;
  submitLabel?: string;
  onSuccess?: () => void;
  onCancel?: () => void;
  resetOnSuccess?: boolean;
}) {
  const [state, formAction] = useActionState<ActionResult, FormData>(action, null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok) {
      if (resetOnSuccess) formRef.current?.reset();
      onSuccess?.();
    }
    // onSuccess is a stable closure from the caller; re-running on identity
    // changes would fire the callback repeatedly.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  return (
    <form ref={formRef} action={formAction} className="space-y-4">
      {hidden
        ? Object.entries(hidden).map(([k, v]) => (
            <input key={k} type="hidden" name={k} value={v} />
          ))
        : null}

      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map((f) => (
          <div
            key={f.name}
            className={clsx(f.width === "half" ? "sm:col-span-1" : "sm:col-span-2")}
          >
            <FieldControl field={f} />
          </div>
        ))}
      </div>

      {state && !state.ok ? (
        <p className="rounded-md border border-negative/30 bg-negative/5 px-3 py-2 text-sm text-negative">
          {state.error}
        </p>
      ) : null}

      <div className="flex items-center justify-end gap-2 pt-1">
        {onCancel ? (
          <Button type="button" variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
        ) : null}
        <SubmitButton label={submitLabel} />
      </div>
    </form>
  );
}

/* -------------------------------------------------------------------------- */
/* Modal                                                                      */
/* -------------------------------------------------------------------------- */

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <div
        className="absolute inset-0 bg-ink/20 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="relative z-10 max-h-[90vh] w-full overflow-y-auto rounded-t-card border border-paper-line bg-paper p-6 shadow-xl sm:max-w-lg sm:rounded-card"
      >
        <h2 className="text-base font-semibold text-ink">{title}</h2>
        {description ? (
          <p className="mt-1 text-sm text-ink-muted">{description}</p>
        ) : null}
        <div className="mt-5">{children}</div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Add / Edit triggers                                                        */
/* -------------------------------------------------------------------------- */

export function FormDialogButton({
  action,
  fields,
  hidden,
  title,
  description,
  triggerLabel,
  submitLabel,
  variant = "primary",
  triggerClassName,
}: {
  action: ServerAction;
  fields: Field[];
  hidden?: Record<string, string>;
  title: string;
  description?: string;
  triggerLabel: string;
  submitLabel?: string;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  triggerClassName?: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        variant={variant}
        className={triggerClassName}
        onClick={() => setOpen(true)}
      >
        {triggerLabel}
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={title}
        description={description}
      >
        <EntityForm
          action={action}
          fields={fields}
          hidden={hidden}
          submitLabel={submitLabel ?? "Save"}
          onSuccess={() => setOpen(false)}
          onCancel={() => setOpen(false)}
        />
      </Modal>
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* Destructive action                                                         */
/* -------------------------------------------------------------------------- */

export function ConfirmButton({
  action,
  hidden,
  label,
  confirmMessage,
  variant = "danger",
}: {
  action: ServerAction;
  hidden: Record<string, string>;
  label: string;
  confirmMessage: string;
  variant?: "danger" | "secondary" | "ghost";
}) {
  const [state, formAction] = useActionState<ActionResult, FormData>(action, null);

  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        if (!window.confirm(confirmMessage)) e.preventDefault();
      }}
      className="inline-flex flex-col items-end"
    >
      {Object.entries(hidden).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <Button type="submit" variant={variant} className="px-2 py-1 text-xs">
        {label}
      </Button>
      {state && !state.ok ? (
        <span className="mt-1 max-w-xs text-right text-xs text-negative">
          {state.error}
        </span>
      ) : null}
    </form>
  );
}
