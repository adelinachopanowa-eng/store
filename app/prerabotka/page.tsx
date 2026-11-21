"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import ListToolbar, { matchesQuery, inPeriod } from "@/components/ListToolbar";
import MaterialPicker from "@/components/MaterialPicker";
import PhotoUpload from "@/components/PhotoUpload";
import { ComboValue } from "@/components/Combobox";
import { MaterialBalance } from "@/lib/types";
import { fmtKg, fmtLv, fmtPrice, fmtDate } from "@/lib/format";
import {
  PageHeader,
  Loading,
  Empty,
  Modal,
  Field,
  FormGrid,
  FormActions,
  FormError,
  VoidButton,
  VoidedBadge,
} from "@/components/ui";

const pct = (n: number | null | undefined) => (n == null ? "—" : `${Number(n).toFixed(1)} %`);
const emptyMat: ComboValue = { id: null, name: "" };
type OutLine = { mat: ComboValue; qty: string; costPct: string };
const emptyLine = (): OutLine => ({ mat: { ...emptyMat }, qty: "", costPct: "" });

export default function ProcessingPage() {
  const [list, setList] = useState<any[]>([]);
  const [query, setQuery] = useState("");
  const [dFrom, setDFrom] = useState("");
  const [dTo, setDTo] = useState("");
  const filtered = useMemo(
    () =>
      list.filter(
        (p: any) =>
          matchesQuery(query, [
            p.seq_no,
            p.in_mat?.name,
            p.note,
            ...(p.wh_processing_outputs || []).map((o: any) => o.wh_materials?.name),
          ]) && inPeriod(p.doc_date, dFrom, dTo)
      ),
    [list, query, dFrom, dTo]
  );
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editItem, setEditItem] = useState<any | null>(null);
  const [materials, setMaterials] = useState<MaterialBalance[]>([]);

  async function loadRefs() {
    const { data } = await supabase.from("wh_material_balances").select("*").order("material_name");
    setMaterials((data as MaterialBalance[]) || []);
  }
  async function loadList() {
    setLoading(true);
    const { data } = await supabase
      .from("wh_processing")
      .select("*, in_mat:input_material_id(name), wh_processing_outputs(quantity_kg, value, unit_cost, wh_materials(name))")
      .eq("voided", false)
      .order("doc_date", { ascending: false })
      .limit(100);
    setList(data || []);
    setLoading(false);
  }
  useEffect(() => {
    loadRefs();
    loadList();
  }, []);

  const outLabel = (p: any) => {
    const names = (p.wh_processing_outputs || []).map((o: any) => o.wh_materials?.name).filter(Boolean);
    if (!names.length) return "—";
    return names.length > 1 ? `${names[0]} +${names.length - 1}` : names[0];
  };

  return (
    <div>
      <PageHeader
        title="Преработка"
        subtitle="Вложен материал → добити материали; фирата се отписва, а себестойността остава върху добитото"
        actions={
          <button
            className="btn-primary"
            onClick={() => {
              setEditItem(null);
              setOpen(true);
            }}
          >
            + Нова преработка
          </button>
        }
      />

      <ListToolbar
        query={query}
        onQuery={setQuery}
        from={dFrom}
        onFrom={setDFrom}
        to={dTo}
        onTo={setDTo}
        shown={filtered.length}
        total={list.length}
        placeholder="№, материал, бележка…"
      />

      {loading ? (
        <Loading />
      ) : filtered.length === 0 ? (
        <Empty text="Няма преработки." />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[900px] rtable">
            <thead>
              <tr>
                <th className="th">№</th>
                <th className="th">Дата</th>
                <th className="th">Вложен материал</th>
                <th className="th">Добито</th>
                <th className="th text-right">Вложено</th>
                <th className="th text-right">Добито кол-во</th>
                <th className="th text-right">Фира</th>
                <th className="th text-right">Добив</th>
                <th className="th text-right">Себестойност</th>
                <th className="th"></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => (
                <tr key={p.id} className="hover:bg-brand-50/60">
                  <td className="td font-semibold text-brand-700" data-label="№">
                    {p.seq_no ?? "—"}
                    {(p.photo_paths?.length ?? 0) > 0 && (
                      <span className="ml-1 text-slate-400" title={`${p.photo_paths.length} снимки`}>
                        📷
                      </span>
                    )}
                  </td>
                  <td className="td whitespace-nowrap" data-label="Дата">{fmtDate(p.doc_date)}</td>
                  <td className="td font-medium text-slate-900" data-label="Вложен материал">
                    {p.in_mat?.name || "—"}
                  </td>
                  <td className="td" data-label="Добито">{outLabel(p)}</td>
                  <td className="td text-right" data-label="Вложено">{fmtKg(p.input_quantity)}</td>
                  <td className="td text-right" data-label="Добито кол-во">{fmtKg(p.output_quantity)}</td>
                  <td className="td text-right text-amber-600" data-label="Фира">{fmtKg(p.waste_quantity)}</td>
                  <td className="td text-right font-semibold" data-label="Добив">{pct(p.yield_pct)}</td>
                  <td className="td text-right" data-label="Себестойност">{fmtLv(p.input_value)}</td>
                  <td className="td rtable-actions">
                    {p.voided ? (
                      <VoidedBadge />
                    ) : (
                      <div className="flex gap-1 items-center">
                        <Link
                          href={`/prerabotka/${p.id}`}
                          className="text-xs text-brand-600 hover:underline px-2 py-1 rounded hover:bg-brand-50"
                        >
                          🖨 Протокол
                        </Link>
                        <button
                          className="text-xs text-slate-500 hover:text-brand-600 px-2 py-1 rounded hover:bg-slate-100"
                          onClick={() => {
                            setEditItem(p);
                            setOpen(true);
                          }}
                        >
                          Редакция
                        </button>
                        <VoidButton
                          onVoid={async (reason) => {
                            const { error } = await supabase.rpc("wh_void_processing", {
                              p_processing_id: p.id,
                              p_reason: reason || null,
                              p_operator_name: null,
                            });
                            if (error) return error.message;
                            loadList();
                            loadRefs();
                          }}
                        />
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ProcessingModal
        open={open}
        onClose={() => setOpen(false)}
        editItem={editItem}
        materials={materials}
        onSaved={() => {
          loadList();
          loadRefs();
        }}
      />
    </div>
  );
}

function ProcessingModal({
  open,
  onClose,
  editItem,
  materials,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  editItem: any | null;
  materials: MaterialBalance[];
  onSaved: () => void;
}) {
  const isEdit = !!editItem;

  const [inputId, setInputId] = useState("");
  const [inputQty, setInputQty] = useState("");
  const [lines, setLines] = useState<OutLine[]>([emptyLine()]);
  const [docDate, setDocDate] = useState("");
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);
  const [photos, setPhotos] = useState<string[]>([]);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [savedSeq, setSavedSeq] = useState<number | null>(null);

  // Снимките се пазят в колоната photo_paths на документа.
  async function persistPhotos(id: string, next: string[]) {
    setPhotos(next);
    const { error } = await supabase.from("wh_processing").update({ photo_paths: next }).eq("id", id);
    if (error) setErr(error.message);
  }

  useEffect(() => {
    if (!open) return;
    if (editItem) {
      setInputId(editItem.input_material_id || "");
      setInputQty(String(editItem.input_quantity ?? ""));
      setLines([emptyLine()]);
      setDocDate(editItem.doc_date ? editItem.doc_date.slice(0, 10) : "");
      setNote(editItem.note || "");
      setPhotos(editItem.photo_paths || []);
    } else {
      setInputId("");
      setInputQty("");
      setLines([emptyLine()]);
      setDocDate(new Date().toISOString().slice(0, 10));
      setNote("");
      setPhotos([]);
    }
    setSavedId(null);
    setSavedSeq(null);
    setErr("");
  }, [open, editItem]);

  const input = materials.find((m) => m.material_id === inputId);
  const inQty = Number(inputQty) || 0;
  const avg = input ? Number(input.avg_price) : 0;
  const inValue = inQty * avg;

  const outQty = lines.reduce((s, l) => s + (Number(l.qty) || 0), 0);
  const waste = inQty - outQty;
  const yieldPct = inQty > 0 ? (outQty / inQty) * 100 : 0;
  const over = outQty > inQty + 0.001;

  // всички редове с дял и сбор ≈100 → по дял; иначе по тегло
  const allPct = lines.length > 0 && lines.every((l) => l.costPct.trim() !== "");
  const pctSum = lines.reduce((s, l) => s + (Number(l.costPct) || 0), 0);
  const usePct = allPct && Math.abs(pctSum - 100) < 0.01;

  const lineValue = (l: OutLine) => {
    const q = Number(l.qty) || 0;
    if (usePct) return (inValue * (Number(l.costPct) || 0)) / 100;
    return outQty > 0 ? (inValue * q) / outQty : 0;
  };

  function setLine(i: number, patch: Partial<OutLine>) {
    setLines((prev) => prev.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  }

  async function save() {
    setErr("");
    setSaving(true);
    try {
      if (isEdit) {
        const { error } = await supabase.rpc("wh_update_processing", {
          p_processing_id: editItem.id,
          p_doc_date: docDate ? new Date(docDate + "T12:00:00").toISOString() : null,
          p_note: note || null,
        });
        if (error) throw new Error(error.message);
      } else {
        if (!inputId) return setErr("Изберете вложен материал.");
        if (inQty <= 0) return setErr("Въведете вложено количество.");
        if (input && inQty > Number(input.quantity_kg) + 0.001)
          return setErr(`Недостатъчна наличност (${fmtKg(input.quantity_kg)}).`);
        if (lines.some((l) => !l.mat.name.trim())) return setErr("Изберете материал на всеки ред.");
        if (lines.some((l) => (Number(l.qty) || 0) <= 0)) return setErr("Въведете количество на всеки ред.");
        if (over) return setErr("Добитото не може да надвишава вложеното.");
        if (allPct && !usePct) return setErr("Сборът на дяловете трябва да е 100%.");

        // нови материали се създават преди записа
        const ids: string[] = [];
        for (const l of lines) {
          if (l.mat.id) {
            ids.push(l.mat.id);
          } else {
            const { data, error } = await supabase.rpc("wh_get_or_create_material", {
              p_name: l.mat.name.trim(),
            });
            if (error) throw new Error(error.message);
            ids.push(data as string);
          }
        }

        const { data: newId, error } = await supabase.rpc("wh_record_processing", {
          p_input_material_id: inputId,
          p_input_quantity: inQty,
          p_outputs: lines.map((l, i) => ({
            material_id: ids[i],
            quantity_kg: Number(l.qty) || 0,
            ...(usePct ? { cost_pct: Number(l.costPct) || 0 } : {}),
          })),
          p_doc_date: docDate ? new Date(docDate + "T12:00:00").toISOString() : new Date().toISOString(),
          p_note: note || null,
          p_operator_name: null,
        });
        if (error) throw new Error(error.message);

        // Записът е готов — модалът превключва към качване на снимки.
        onSaved();
        const id = newId as string;
        setPhotos([]);
        setSavedId(id);
        const { data: row } = await supabase
          .from("wh_processing")
          .select("seq_no")
          .eq("id", id)
          .single();
        if (row?.seq_no != null) setSavedSeq(row.seq_no);
        return;
      }
      onSaved();
      onClose();
    } catch (e: any) {
      setErr(e.message || "Грешка при запис");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        savedId
          ? "Преработката е записана"
          : isEdit
          ? `Редакция на преработка №${editItem?.seq_no ?? ""}`
          : "Нова преработка"
      }
      wide
    >
      <div className="space-y-4">
        {savedId ? (
          <>
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
              Преработка{savedSeq != null ? ` № ${savedSeq}` : ""} е записана. Наличностите са
              обновени.
            </div>

            <Field label="Снимки" hint="от телефон се отваря направо камерата">
              <PhotoUpload
                folder={`processing/${savedId}`}
                paths={photos}
                onChange={(next) => persistPhotos(savedId, next)}
              />
            </Field>

            <FormError msg={err} />
            <FormActions>
              <Link href={`/prerabotka/${savedId}`} className="btn-secondary">
                🖨 Протокол
              </Link>
              <button className="btn-primary" onClick={onClose}>
                Готово
              </button>
            </FormActions>
          </>
        ) : (
        <>
        {isEdit ? (
          <div className="rounded-lg bg-slate-50 p-3 text-sm space-y-1">
            <div>
              <span className="text-slate-500">Вложено: </span>
              <span className="font-medium">
                {editItem?.in_mat?.name} · {fmtKg(editItem?.input_quantity)} · {fmtLv(editItem?.input_value)}
              </span>
            </div>
            <div>
              <span className="text-slate-500">Добито: </span>
              <span className="font-medium">{fmtKg(editItem?.output_quantity)}</span>
              <span className="text-slate-500"> · фира </span>
              <span className="font-medium">{fmtKg(editItem?.waste_quantity)}</span>
              <span className="text-slate-500"> · добив </span>
              <span className="font-medium">{pct(editItem?.yield_pct)}</span>
            </div>
            <p className="text-xs text-slate-400 pt-1">
              Количествата не се редактират. За корекция анулирайте и въведете нова преработка.
            </p>
          </div>
        ) : (
          <>
            <Field label="Вложен материал" required>
              <MaterialPicker
                all={materials.map((m) => ({ id: m.material_id, name: m.material_name }))}
                inStock={materials.map((m) => ({
                  id: m.material_id,
                  name: m.material_name,
                  qty: Number(m.quantity_kg),
                }))}
                value={{ id: inputId || null, name: input?.material_name || "" }}
                onChange={(v) => setInputId(v.id || "")}
                placeholder="Търси материал…"
                allowCreate={false}
              />
            </Field>

            <FormGrid cols={2}>
              <Field label="Вложено количество (т)" required>
                <input
                  className="input"
                  type="number"
                  step="0.001"
                  value={inputQty}
                  onChange={(e) => setInputQty(e.target.value)}
                />
              </Field>
              <Field label="Налично">
                <div className="input bg-slate-50 tabular-nums">
                  {input ? `${fmtKg(input.quantity_kg)} · ${fmtPrice(input.avg_price)}` : "—"}
                </div>
              </Field>
            </FormGrid>

            {/* добити материали */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="label mb-0">Добити материали</label>
                <button
                  type="button"
                  className="text-sm text-brand-600 hover:underline"
                  onClick={() => setLines([...lines, emptyLine()])}
                >
                  + Добави материал
                </button>
              </div>

              <div className="space-y-2">
                {lines.map((l, i) => (
                  <div key={i} className="rounded-lg border border-slate-200 p-2 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <MaterialPicker
                          all={materials.map((m) => ({ id: m.material_id, name: m.material_name }))}
                          inStock={materials.map((m) => ({
                            id: m.material_id,
                            name: m.material_name,
                            qty: Number(m.quantity_kg),
                          }))}
                          value={l.mat}
                          onChange={(v) => setLine(i, { mat: v })}
                          placeholder="Добит материал"
                        />
                      </div>
                      <button
                        type="button"
                        className="text-slate-400 hover:text-red-600 px-1 mt-2"
                        onClick={() => setLines(lines.length > 1 ? lines.filter((_, j) => j !== i) : lines)}
                        title="Премахни реда"
                      >
                        ×
                      </button>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 items-end">
                      <Field label="Количество (т)">
                        <input
                          className="input"
                          type="number"
                          step="0.001"
                          value={l.qty}
                          onChange={(e) => setLine(i, { qty: e.target.value })}
                        />
                      </Field>
                      <Field label="Дял от себест. (%)" hint="по желание">
                        <input
                          className="input"
                          type="number"
                          step="0.1"
                          placeholder="по тегло"
                          value={l.costPct}
                          onChange={(e) => setLine(i, { costPct: e.target.value })}
                        />
                      </Field>
                      <div className="min-w-0 text-sm text-slate-500 pb-2 col-span-2 sm:col-span-1 sm:text-right">
                        {(Number(l.qty) || 0) > 0 && inValue > 0 ? (
                          <>
                            <span className="tabular-nums font-medium text-slate-700">
                              {fmtPrice(lineValue(l) / (Number(l.qty) || 1))}
                            </span>
                            <span className="text-slate-400"> · {fmtLv(lineValue(l))}</span>
                          </>
                        ) : (
                          "—"
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {allPct && !usePct && (
                <div className="mt-2 text-sm text-amber-600">
                  Сборът на дяловете е {pctSum.toFixed(1)} % — трябва да е 100 %.
                </div>
              )}
            </div>

            {/* преглед */}
            {input && inQty > 0 && (
              <div className="rounded-lg bg-slate-50 p-3 text-sm space-y-1">
                <div>
                  Вложена себестойност <b>{fmtLv(inValue)}</b> (по средна цена {fmtPrice(avg)}) — прехвърля се
                  изцяло върху добитите материали.
                </div>
                <div className={over ? "text-red-600" : "text-slate-700"}>
                  Фира <b>{fmtKg(Math.max(waste, 0))}</b> · добив{" "}
                  <b className={over ? "text-red-600" : yieldPct > 0 ? "text-emerald-600" : ""}>
                    {pct(yieldPct)}
                  </b>
                  {over && " — добитото надвишава вложеното"}
                </div>
              </div>
            )}
          </>
        )}

        <FormGrid cols={2}>
          <Field label="Дата">
            <input
              className="input"
              type="date"
              value={docDate}
              onChange={(e) => setDocDate(e.target.value)}
            />
          </Field>
          <Field label="Бележка">
            <input className="input" value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
        </FormGrid>

        {isEdit && (
          <Field label="Снимки" hint="от телефон се отваря направо камерата">
            <PhotoUpload
              folder={`processing/${editItem.id}`}
              paths={photos}
              onChange={(next) => persistPhotos(editItem.id, next)}
            />
          </Field>
        )}

        <FormError msg={err} />
        <FormActions>
          <button className="btn-secondary" onClick={onClose}>
            Отказ
          </button>
          <button className="btn-primary" onClick={save} disabled={saving}>
            {saving ? "Запис…" : isEdit ? "Запази промените" : "Преработи"}
          </button>
        </FormActions>
        </>
        )}
      </div>
    </Modal>
  );
}
