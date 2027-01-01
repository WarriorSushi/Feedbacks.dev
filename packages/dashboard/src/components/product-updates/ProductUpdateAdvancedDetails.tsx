"use client";

import * as React from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ProductUpdateField } from "./ProductUpdatePresentation";
import type { ProductUpdateForm } from "./product-update-model";

interface ProductUpdateAdvancedDetailsProps {
  advancedRef: React.RefObject<HTMLDetailsElement | null>;
  form: ProductUpdateForm;
  fieldErrors: Record<string, string>;
  onUpdateForm: (key: Exclude<keyof ProductUpdateForm, "ctas">, value: string) => void;
  onUpdateCta: (index: number, key: "label" | "url", value: string) => void;
  onAddCta: () => void;
  onRemoveCta: (index: number) => void;
}

export function ProductUpdateAdvancedDetails({
  advancedRef,
  form,
  fieldErrors,
  onUpdateForm,
  onUpdateCta,
  onAddCta,
  onRemoveCta,
}: ProductUpdateAdvancedDetailsProps) {
  return (
    <details ref={advancedRef} className="mt-5 rounded-md border p-4">
      <summary className="cursor-pointer text-sm font-medium">
        Advanced details
      </summary>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <ProductUpdateField label="Version label" error={fieldErrors.versionLabel}>
          <Input
            aria-invalid={Boolean(fieldErrors.versionLabel)}
            value={form.versionLabel}
            maxLength={32}
            placeholder="v2.4"
            onChange={(event) => onUpdateForm("versionLabel", event.target.value)}
          />
        </ProductUpdateField>
        <ProductUpdateField label="Expires" error={fieldErrors.expiresAt}>
          <Input
            aria-invalid={Boolean(fieldErrors.expiresAt)}
            type="datetime-local"
            value={form.expiresAt}
            onChange={(event) => onUpdateForm("expiresAt", event.target.value)}
          />
        </ProductUpdateField>
      </div>
      <div
        data-field-error={fieldErrors.ctas || fieldErrors.cta ? "true" : undefined}
        className={`mt-5 border-t pt-4 ${fieldErrors.ctas || fieldErrors.cta ? "rounded-md bg-destructive/10 p-3 ring-1 ring-destructive/70" : ""}`}
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium">Action buttons</p>
            <p className="text-xs text-muted-foreground">
              Add up to four links. The first is the primary action.
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={form.ctas.length >= 4}
            onClick={onAddCta}
          >
            <Plus className="mr-1.5 h-4 w-4" />
            Add button
          </Button>
        </div>
        <div className="mt-3 space-y-3">
          {form.ctas.map((cta, index) => (
            <div
              key={index}
              className="grid gap-3 rounded-md border bg-muted/20 p-3 sm:grid-cols-[minmax(0,0.7fr)_minmax(0,1.3fr)_auto]"
            >
              <ProductUpdateField label={`Button ${index + 1} label`}>
                <Input
                  aria-invalid={Boolean(fieldErrors.ctas || fieldErrors.cta)}
                  value={cta.label}
                  maxLength={40}
                  onChange={(event) => onUpdateCta(index, "label", event.target.value)}
                />
              </ProductUpdateField>
              <ProductUpdateField label={`Button ${index + 1} URL`}>
                <Input
                  aria-invalid={Boolean(fieldErrors.ctas || fieldErrors.cta)}
                  value={cta.url}
                  maxLength={2048}
                  placeholder="/new-feature or https://example.com"
                  onChange={(event) => onUpdateCta(index, "url", event.target.value)}
                />
              </ProductUpdateField>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="self-end"
                aria-label={`Remove button ${index + 1}`}
                onClick={() => onRemoveCta(index)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </div>
        {fieldErrors.ctas || fieldErrors.cta ? (
          <p className="mt-2 text-xs font-medium text-destructive" role="alert">
            {fieldErrors.ctas || fieldErrors.cta}
          </p>
        ) : null}
      </div>
    </details>
  );
}
