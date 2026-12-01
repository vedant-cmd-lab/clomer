"use client";

import { startTransition, type FormEvent } from "react";

/* Submits a form to a useActionState action without React's automatic form reset. With a plain
   `<form action>`, React resets the form after every action, which puts controlled dropdowns and
   checkboxes back to their defaults and loses what was typed when the server refuses it. The
   clicked button's name and value are kept (for "publish" / "save draft" style buttons). */
export function useKeptSubmit(dispatch: (form: FormData) => void) {
  return (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const form = new FormData(event.currentTarget, submitter);
    startTransition(() => dispatch(form));
  };
}
