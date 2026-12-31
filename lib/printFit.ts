"use client";

import { useEffect } from "react";

/**
 * Свива документа точно колкото да се побере на един лист А4.
 *
 * Листът е A4 с полета 14mm (виж @page в globals.css), тоест печатната площ
 * е 297 − 2×14 = 269mm. Ако съдържанието е по-високо, листът се смалява
 * пропорционално, вместо да прелее на втора, почти празна страница.
 *
 * Височината се мери с изрично нулирани min-height и padding, защото
 * браузърът не винаги е приложил печатните стилове в мига на beforeprint —
 * така мярката съвпада с това, което наистина отива на принтера.
 */
const PRINTABLE_MM = 269;
const PX_PER_MM = 96 / 25.4;
/** Под 60% текстът става нечетим — по-добре втори лист, отколкото лупа. */
const MIN_ZOOM = 0.6;

export function useFitOnePage(ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    function fit() {
      const node = ref.current;
      if (!node) return;

      const style = node.style as CSSStyleDeclaration & { zoom?: string };
      style.zoom = "1";

      // Телефонната подредба е по-висока от печатната (класовете sm: не важат
      // под 640px), затова там не смаляваме — иначе излиза ненужно дребно.
      if (window.innerWidth < 640) return;

      const prevMinHeight = node.style.minHeight;
      const prevPadding = node.style.padding;
      node.style.minHeight = "0";
      node.style.padding = "0";
      const heightMm = node.scrollHeight / PX_PER_MM;
      node.style.minHeight = prevMinHeight;
      node.style.padding = prevPadding;

      if (heightMm > PRINTABLE_MM) {
        style.zoom = String(Math.max(MIN_ZOOM, PRINTABLE_MM / heightMm));
      }
    }

    function reset() {
      const node = ref.current;
      if (!node) return;
      (node.style as CSSStyleDeclaration & { zoom?: string }).zoom = "1";
    }

    window.addEventListener("beforeprint", fit);
    window.addEventListener("afterprint", reset);
    return () => {
      window.removeEventListener("beforeprint", fit);
      window.removeEventListener("afterprint", reset);
    };
  }, [ref]);
}
