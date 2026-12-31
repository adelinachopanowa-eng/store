"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import ListToolbar, { matchesQuery, inPeriod } from "@/components/ListToolbar";
import { MaterialBalance, Supplier } from "@/lib/types";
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
  InvoiceBadge,
} from "@/components/ui";
import Combobox, { ComboValue } from "@/components/Combobox";
import MaterialPicker from "@/components/MaterialPicker";
import PhotoUpload from "@/components/PhotoUpload";

type Line = { mat: ComboValue; qty: string; price: string };
const emptyLine = (): Line => ({ mat: { id: null, name: "" }, qty: "", price: "" });
const emptyMat: ComboValue = { id: null, name: "" };

// Кратко описание на закупените материали по доставка
function matLabel(d: any) {
  const names: string[] = (d.wh_delivery_allocations || [])
    .map((a: any) => a.wh_materials?.name || a.client_name)
    .filter(Boolean);
  if (!names.length) return "—";
  const uniq = Array.from(new Set(names));
  return (
    <span title={uniq.join(", ")}>
      {uniq[0]}
      {uniq.length > 1 && <span className="text-slate-400"> +{uniq.length - 1}</span>}
    </span>
  );
}

export default function DeliveriesPage() {
  const [list, setList] = useState<any[]>([]);
  const [query, setQuery] = useState("");
  const [dFrom, setDFrom] = useState("");
  const [dTo, setDTo] = useState("");
  const filtered = useMemo(
    () =>
      list.filter(
        (d: any) =>
          matchesQuery(query, [d.seq_no, d.doc_number, d.wh_suppliers?.name, d.supplier_name, ...(d.wh_delivery_allocations||[]).flatMap((a:any)=>[a.client_name, a.wh_materials?.name])]) && inPeriod(d.doc_date, dFrom, dTo)
      ),
    [list, query, dFrom, dTo]
  );
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editItem, setEditItem] = useState<any | null>(null);

  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [materials, setMaterials] = useState<MaterialBalance[]>([]);

  async function loadRefs() {
    const [s, m] = await Promise.all([
      supabase.from("wh_suppliers").select("*").eq("active", true).order("name"),
      supabase.from("wh_material_balances").select("*").order("material_name"),
    ]);
    setSuppliers((s.data as Supplier[]) || []);
    setMaterials((m.data as MaterialBalance[]) || []);
  }
  async function loadList() {
    setLoading(true);
    const { data } = await supabase
      .from("wh_deliveries")
      .select("*, wh_suppliers(name), wh_delivery_allocations(material_id, quantity_kg, unit_price, value, client_name, wh_materials(name))")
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

  return (
    <div>
      <PageHeader
        title="Доставки"
        subtitle="Всеки материал със своето количество и своя цена"
        actions={
          <button
            className="btn-primary"
            onClick={() => {
              setEditItem(null);
              setOpen(true);
            }}
          >
            + Нова доставка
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
        placeholder="№, документ, доставчик, материал…"
      />

      {loading ? (
        <Loading />
      ) : filtered.length === 0 ? (
        <Empty text="Няма въведени доставки." />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[640px] rtable">
            <thead className="bg-slate-50">
              <tr>
                <th className="th">Скл. №</th>
                <th className="th">Дата</th>
                <th className="th">Документ №</th>
                <th className="th">Доставчик</th>
                <th className="th">Материал</th>
                <th className="th text-right">Нето</th>
                <th className="th text-right">Цена</th>
                <th className="th text-right">Стойност</th>
                <th className="th">Фактура</th>
                <th className="th">Плащане</th>
                <th className="th"></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((d) => (
                <tr key={d.id} className={`hover:bg-slate-50 ${d.voided ? "opacity-50" : ""}`}>
                  <td data-label="Скл. №" className="td font-semibold text-slate-700">{d.seq_no ?? "—"}</td>
                  <td data-label="Дата" className="td whitespace-nowrap">{fmtDate(d.doc_date)}</td>
                  <td data-label="Документ №" className="td">
                    {d.doc_number || "—"}
                    {(d.photo_paths?.length ?? 0) > 0 && (
                      <span className="ml-1 text-slate-400" title={`${d.photo_paths.length} снимки`}>📷</span>
                    )}
                  </td>
                  <td data-label="Доставчик" className="td">{d.wh_suppliers?.name || d.supplier_name || "—"}</td>
                  <td data-label="Материал" className="td">{matLabel(d)}</td>
                  <td data-label="Нето" className="td text-right">{fmtKg(d.net_quantity)}</td>
                  <td data-label="Цена" className="td text-right">
                    {d.unit_price != null ? (
                      fmtPrice(d.unit_price)
                    ) : d.total_value != null && Number(d.net_quantity) > 0 ? (
                      <span title="различни цени по редовете — показано е средното">
                        ~{fmtPrice(Number(d.total_value) / Number(d.net_quantity))}
                      </span>
                    ) : (
                      <span className="text-amber-500 text-xs">без цена</span>
                    )}
                  </td>
                  <td data-label="Стойност" className="td text-right font-medium">{d.total_value != null ? fmtLv(d.total_value) : "—"}</td>
                  <td data-label="Фактура" className="td">
                    {d.needs_invoice && <InvoiceBadge invoiced={d.invoiced} number={d.invoice_number} />}
                  </td>
                  <td data-label="Плащане" className="td">
                    <span className={`badge ${d.paid ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}>
                      {d.payment_method === "bank" ? "Банка" : "Брой"} · {d.paid ? "Платено" : "Не"}
                    </span>
                  </td>
                  <td className="td rtable-actions">
                    {d.voided ? (
                      <VoidedBadge />
                    ) : (
                      <div className="flex gap-1 items-center">
                        <button
                          className="text-xs text-slate-500 hover:text-brand-600 px-2 py-1 rounded hover:bg-slate-100"
                          onClick={() => { setEditItem(d); setOpen(true); }}
                        >
                          Редакция
                        </button>
                        <VoidButton
                          onVoid={async (reason) => {
                            const { error } = await supabase.rpc("wh_void_delivery", {
                              p_delivery_id: d.id,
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

      <DeliveryModal
        open={open}
        onClose={() => setOpen(false)}
        editItem={editItem}
        suppliers={suppliers}
        materials={materials}
        onSaved={() => { loadList(); loadRefs(); }}
      />
    </div>
  );
}

// ─── New / Edit modal ────────────────────────────────────────────────────────

function DeliveryModal({
  open,
  onClose,
  editItem,
  suppliers,
  materials,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  editItem: any | null;
  suppliers: Supplier[];
  materials: MaterialBalance[];
  onSaved: () => void;
}) {
  const isEdit = !!editItem;

  const [supplier, setSupplier] = useState<ComboValue>({ id: null, name: "" });
  const [pay, setPay] = useState<"cash" | "bank">("cash");
  const [paid, setPaid] = useState(false);
  const [needsInvoice, setNeedsInvoice] = useState(false);
  const [invoiced, setInvoiced] = useState(false);
  const [invNumber, setInvNumber] = useState("");
  const [invDate, setInvDate] = useState("");
  const [docNumber, setDocNumber] = useState("");
  const [docDate, setDocDate] = useState("");
  const [note, setNote] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [lines, setLines] = useState<Line[]>([emptyLine()]);
  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);

  // Populate form when editItem changes
  useEffect(() => {
    if (!open) return;
    if (editItem) {
      setSupplier(
        editItem.supplier_id
          ? { id: editItem.supplier_id, name: editItem.wh_suppliers?.name || "" }
          : { id: null, name: editItem.supplier_name || "" }
      );
      setPay(editItem.payment_method || "cash");
      setPaid(!!editItem.paid);
      setNeedsInvoice(!!editItem.needs_invoice);
      setInvoiced(!!editItem.invoiced);
      setInvNumber(editItem.invoice_number || "");
      setInvDate(editItem.invoice_date ? editItem.invoice_date.slice(0, 10) : "");
      setDocNumber(editItem.doc_number || "");
      setDocDate(editItem.doc_date ? editItem.doc_date.slice(0, 10) : "");
      setNote(editItem.note || "");
      setPhotos(editItem.photo_paths || []);
      setLines(
        ((editItem.wh_delivery_allocations || []) as any[]).map((a) => ({
          mat: { id: a.material_id, name: a.wh_materials?.name || "" },
          qty: String(a.quantity_kg ?? ""),
          // При по-старите доставки цената стои само в заглавието — иначе
          // записът на редакция би я изтрил.
          price:
            a.unit_price != null
              ? String(a.unit_price)
              : editItem.unit_price != null
              ? String(editItem.unit_price)
              : "",
        }))
      );
    } else {
      setSupplier({ id: null, name: "" });
      setPay("cash");
      setPaid(false);
      setNeedsInvoice(false);
      setInvoiced(false);
      setInvNumber("");
      setInvDate("");
      setDocNumber("");
      setDocDate("");
      setNote("");
      setPhotos([]);
      setLines([emptyLine()]);
    }
    setErr("");
  }, [open, editItem]);

  const lineQty = (l: Line) => Number(l.qty) || 0;
  const lineVal = (l: Line) => (l.price !== "" ? lineQty(l) * Number(l.price) : null);
  const netN = useMemo(() => lines.reduce((s, l) => s + lineQty(l), 0), [lines]);
  const total = useMemo(() => {
    const vals = lines.map(lineVal).filter((v): v is number => v != null);
    return vals.length ? vals.reduce((s, v) => s + v, 0) : null;
  }, [lines]);
  const priced = lines.filter((l) => l.price !== "").length;

  function setLine(i: number, patch: Partial<Line>) {
    setLines((prev) => prev.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  }

  async function save() {
    setErr("");
    if (!isEdit && netN <= 0) return setErr("Добавете поне един ред с количество.");

    setSaving(true);
    try {
      if (isEdit) {
        // Edit mode: update metadata only
        const { error } = await supabase.rpc("wh_update_delivery", {
          p_delivery_id: editItem.id,
          p_doc_number: docNumber || null,
          p_doc_date: docDate ? new Date(docDate + "T12:00:00").toISOString() : null,
          p_supplier_id: supplier.id,
          p_supplier_name: supplier.id ? null : supplier.name || null,
          p_unit_price: null, // цените се задават по редове
          p_payment_method: pay,
          p_paid: paid,
          p_note: note || null,
          p_needs_invoice: needsInvoice,
          p_invoiced: needsInvoice ? invoiced : false,
          p_invoice_number: needsInvoice && invoiced ? invNumber || null : null,
          p_invoice_date: needsInvoice && invoiced && invDate ? new Date(invDate + "T12:00:00").toISOString() : null,
        });
        if (error) throw new Error(error.message);

        // Цените се поправят по редове, без да се пипат количествата.
        const prices = lines
          .filter((l) => l.mat.id)
          .map((l) => ({ material_id: l.mat.id, unit_price: l.price !== "" ? Number(l.price) : null }));
        if (prices.length) {
          const { error: pe } = await supabase.rpc("wh_set_delivery_prices", {
            p_delivery_id: editItem.id,
            p_prices: prices,
          });
          if (pe) throw new Error(pe.message);
        }
      } else {
        // Нова доставка — всеки ред носи своето количество и своята цена.
        if (lines.some((l) => !l.mat.name.trim())) return setErr("Изберете или въведете материал за всеки ред.");
        if (lines.some((l) => lineQty(l) <= 0)) return setErr("Въведете количество на всеки ред.");

        const ids: string[] = [];
        for (const l of lines) {
          if (l.mat.id) {
            ids.push(l.mat.id);
          } else {
            const { data, error } = await supabase.rpc("wh_get_or_create_material", { p_name: l.mat.name.trim() });
            if (error) throw new Error(error.message);
            ids.push(data as string);
          }
        }
        if (new Set(ids).size !== ids.length) return setErr("Един и същ материал е добавен два пъти.");

        const { error } = await supabase.rpc("wh_record_delivery", {
          p_supplier_id: supplier.id,
          p_supplier_name: supplier.id ? null : supplier.name || null,
          p_net_quantity: null, // извежда се от редовете
          p_unit_price: null,
          p_payment_method: pay,
          p_paid: paid,
          p_doc_number: docNumber || null,
          p_doc_date: docDate ? new Date(docDate + "T12:00:00").toISOString() : new Date().toISOString(),
          p_note: note || null,
          p_operator_name: null,
          p_allocations: lines.map((l, i) => ({
            material_id: ids[i],
            quantity_kg: lineQty(l),
            ...(l.price !== "" ? { unit_price: Number(l.price) } : {}),
          })),
        });
        if (error) throw new Error(error.message);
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
    <Modal open={open} onClose={onClose} title={isEdit ? "Редакция на доставка" : "Нова доставка"} wide>
      <div className="space-y-4">
        <FormGrid cols={3}>
          <Field label="Доставчик" hint="изберете от базата или въведете нов">
            <Combobox
              items={suppliers.map((s) => ({ id: s.id, name: s.name }))}
              value={supplier}
              onChange={setSupplier}
              placeholder="Име на доставчик"
            />
          </Field>
          <Field label="Документ №">
            <input className="input" value={docNumber} onChange={(e) => setDocNumber(e.target.value)} />
          </Field>
          <Field label="Дата">
            <input className="input" type="date" value={docDate} onChange={(e) => setDocDate(e.target.value)} />
          </Field>
        </FormGrid>

        {/* ─── Редове: материал · количество · цена ─── */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="label mb-0">Материали в доставката</label>
            {!isEdit && (
              <button
                type="button"
                className="text-sm text-brand-600 hover:underline"
                onClick={() => setLines([...lines, emptyLine()])}
              >
                + Добави материал
              </button>
            )}
          </div>

          {isEdit && (
            <p className="mb-2 text-xs text-slate-400">
              Количествата не се редактират, защото движат наличностите — за корекция анулирайте и
              въведете наново. Цените може да се поправят тук.
            </p>
          )}

          <div className="hidden sm:grid grid-cols-[minmax(0,1fr)_110px_120px_120px_32px] gap-2 px-1 pb-1 text-xs font-medium text-slate-400">
            <div>Материал</div>
            <div className="text-right">Количество (т)</div>
            <div className="text-right">Цена (€/т)</div>
            <div className="text-right">Стойност</div>
            <div></div>
          </div>

          <div className="space-y-3 sm:space-y-2">
            {lines.map((l, i) => (
              <div
                key={i}
                className="rounded-lg border border-slate-200 p-2 sm:border-0 sm:p-0 sm:grid sm:grid-cols-[minmax(0,1fr)_110px_120px_120px_32px] sm:gap-2 sm:items-center"
              >
                <div className="min-w-0">
                  {isEdit ? (
                    <div className="input bg-slate-50 truncate">{l.mat.name || "—"}</div>
                  ) : (
                    <MaterialPicker
                      all={materials.map((m) => ({ id: m.material_id, name: m.material_name }))}
                      inStock={materials.map((m) => ({
                        id: m.material_id,
                        name: m.material_name,
                        qty: Number(m.quantity_kg),
                      }))}
                      value={l.mat}
                      onChange={(v) => setLine(i, { mat: v })}
                      placeholder="Материал"
                    />
                  )}
                </div>

                <div className="mt-2 grid grid-cols-2 gap-2 sm:mt-0 sm:contents">
                  <Field label="Количество (т)" className="sm:hidden">
                    <input
                      className="input text-right"
                      type="number"
                      step="0.001"
                      inputMode="decimal"
                      value={l.qty}
                      readOnly={isEdit}
                      disabled={isEdit}
                      onChange={(e) => setLine(i, { qty: e.target.value })}
                    />
                  </Field>
                  <input
                    className="input text-right hidden sm:block"
                    type="number"
                    step="0.001"
                    inputMode="decimal"
                    value={l.qty}
                    readOnly={isEdit}
                    disabled={isEdit}
                    onChange={(e) => setLine(i, { qty: e.target.value })}
                  />

                  <Field label="Цена (€/т)" className="sm:hidden">
                    <input
                      className="input text-right"
                      type="number"
                      step="0.01"
                      inputMode="decimal"
                      placeholder="по-късно"
                      value={l.price}
                      onChange={(e) => setLine(i, { price: e.target.value })}
                    />
                  </Field>
                  <input
                    className="input text-right hidden sm:block"
                    type="number"
                    step="0.01"
                    inputMode="decimal"
                    placeholder="по-късно"
                    value={l.price}
                    onChange={(e) => setLine(i, { price: e.target.value })}
                  />
                </div>

                <div className="mt-2 flex items-center justify-between sm:mt-0 sm:contents">
                  <span className="micro-label text-slate-400 sm:hidden">Стойност</span>
                  <div className="min-w-0 text-right text-sm tabular-nums font-medium text-slate-700 [overflow-wrap:anywhere]">
                    {lineVal(l) != null ? fmtLv(lineVal(l) as number) : "—"}
                  </div>
                  {!isEdit && (
                    <button
                      type="button"
                      className="text-slate-400 hover:text-red-600 px-2 sm:px-0 sm:text-center"
                      title="Премахни реда"
                      onClick={() => setLines(lines.length > 1 ? lines.filter((_, j) => j !== i) : lines)}
                    >
                      ×
                    </button>
                  )}
                  {isEdit && <span className="hidden sm:block" />}
                </div>
              </div>
            ))}
          </div>

          {netN > 0 && (
            <div className="mt-2 flex flex-wrap justify-end gap-x-4 gap-y-1 rounded-lg bg-slate-50 px-3 py-2 text-sm">
              <span>
                <span className="text-slate-500">Общо количество: </span>
                <span className="font-semibold tabular-nums">{fmtKg(netN)}</span>
              </span>
              <span>
                <span className="text-slate-500">Обща стойност: </span>
                <span className="font-semibold tabular-nums">{total != null ? fmtLv(total) : "—"}</span>
              </span>
              {total != null && priced < lines.length && (
                <span className="basis-full text-right text-xs text-amber-600">
                  {lines.length - priced} реда са без цена — стойността е само за останалите.
                </span>
              )}
            </div>
          )}
        </div>

        <FormGrid cols={2}>
          <Field label="Начин на плащане">
            <select className="input" value={pay} onChange={(e) => setPay(e.target.value as any)}>
              <option value="cash">В брой</option>
              <option value="bank">По банка</option>
            </select>
          </Field>
          <Field label="Статус">
            <label className="input flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={paid} onChange={(e) => setPaid(e.target.checked)} className="h-4 w-4" />
              <span className="text-sm text-slate-700">Платено</span>
            </label>
          </Field>
        </FormGrid>

        {isEdit && (
          <div className="rounded-lg border border-slate-200 p-3 space-y-3">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={needsInvoice} onChange={(e) => { setNeedsInvoice(e.target.checked); if (!e.target.checked) setInvoiced(false); }} className="h-4 w-4" />
              <span className="text-sm font-medium text-slate-700">Очаква фактура</span>
            </label>
            {needsInvoice && (
              <>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={invoiced} onChange={(e) => setInvoiced(e.target.checked)} className="h-4 w-4" />
                  <span className="text-sm text-slate-700">Фактурирана</span>
                </label>
                {invoiced && (
                  <FormGrid cols={2}>
                    <Field label="Фактура №">
                      <input className="input" value={invNumber} onChange={(e) => setInvNumber(e.target.value)} />
                    </Field>
                    <Field label="Дата на фактура">
                      <input className="input" type="date" value={invDate} onChange={(e) => setInvDate(e.target.value)} />
                    </Field>
                  </FormGrid>
                )}
              </>
            )}
          </div>
        )}

        <Field label="Бележка">
          <input className="input" value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>

        <Field label="Снимки">
          {isEdit ? (
            <PhotoUpload
              folder={`deliveries/${editItem.id}`}
              paths={photos}
              onChange={async (next) => {
                setPhotos(next);
                await supabase.from("wh_deliveries").update({ photo_paths: next }).eq("id", editItem.id);
              }}
            />
          ) : (
            <p className="text-xs text-slate-400">Снимки могат да се добавят след запис на доставката.</p>
          )}
        </Field>

        <FormError msg={err} />
        <FormActions>
          <button className="btn-secondary" onClick={onClose}>Отказ</button>
          <button className="btn-primary" onClick={save} disabled={saving}>
            {saving ? "Запис…" : isEdit ? "Запази промените" : "Запиши доставка"}
          </button>
        </FormActions>
      </div>
    </Modal>
  );
}
