"use client";
import { useForm, type FieldValues, type UseFormProps } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";

/** react-hook-form wired to a Zod schema. The same schema is reused on the server. */
export function useZodForm<S extends z.ZodTypeAny>(schema: S, props?: Omit<UseFormProps<z.input<S> & FieldValues, unknown, z.output<S>>, "resolver">) {
  return useForm<z.input<S> & FieldValues, unknown, z.output<S>>({
    ...props,
    resolver: zodResolver(schema) as never,
    mode: props?.mode ?? "onTouched",
  });
}
