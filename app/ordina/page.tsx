"use client";

import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";

type Prodotto = { id: string; nome: string; categoria: string; a_peso: boolean; };
type ElementoCarrello = { prodotto: Prodotto; quantita: number; };

export default function PaginaPubblicaOrdini() {
  const [tab, setTab] = useState<"ordina" | "storico">("ordina");
  const [prodotti, setProdotti] = useState<Prodotto[]>([]);
  const [carrello, setCarrello] = useState<ElementoCarrello[]>([]);
  const [ricerca, setRicerca] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [inviando, setInviando] = useState(false);

  // Dati Cliente
  const [nome, setNome] = useState("");
  const [telefono, setTelefono] = useState("");
  const [dataRitiro, setDataRitiro] = useState("");
  const [fascia, setFascia] = useState("Mattina");
  const [ora, setOra] = useState("");
  const [note, setNote] = useState("");

  // Storico
  const [telefonoStorico, setTelefonoStorico] = useState("");
  const [ordiniStorico, setOrdiniStorico] = useState<any[]>([]);
  const [loadingStorico, setLoadingStorico] = useState(false);
  const [ricercaEffettuata, setRicercaEffettuata] = useState(false);

  const categorie = ["Pane", "Pizzeria", "Colazione", "Primi Piatti", "Rosticceria", "Dolci", "Focaccia"];

  useEffect(() => {
    const fetchProdotti = async () => {
      const { data } = await supabase.from("prodotti").select("*").eq("attivo", true);
      if (data) setProdotti(data);
    };
    fetchProdotti();
    setDataRitiro(new Date().toISOString().split("T")[0]);
  }, []);

  const aggiornaQuantita = (p: Prodotto, delta: number) => {
    setCarrello((prev) => {
      const esistente = prev.find((i) => i.prodotto.id === p.id);
      if (esistente) {
        const nuovaQ = esistente.quantita + (p.a_peso ? delta * 50 : delta);
        if (nuovaQ <= 0) return prev.filter((i) => i.prodotto.id !== p.id);
        return prev.map((i) => (i.prodotto.id === p.id ? { ...i, quantita: nuovaQ } : i));
      }
      if (delta > 0) return [...prev, { prodotto: p, quantita: p.a_peso ? 100 : 1 }];
      return prev;
    });
  };

  const ottieniQ = (id: string) => carrello.find((i) => i.prodotto.id === id)?.quantita || 0;

  const inviaOrdine = async () => {
    if (!nome.trim() || !telefono.trim() || !dataRitiro || !ora || carrello.length === 0) {
      alert("Completa tutti i campi obbligatori!");
      return;
    }
    if (inviando) return;
    setInviando(true);

    try {
      const telefonoPulito = telefono.replace(/\s+/g, "");
      let clienteId = null;

      const { data: clienteEsistente } = await supabase
        .from("clienti")
        .select("id, ordini_totali")
        .eq("telefono", telefonoPulito)
        .maybeSingle();

      if (clienteEsistente) {
        clienteId = clienteEsistente.id;
        await supabase
          .from("clienti")
          .update({ ordini_totali: (clienteEsistente.ordini_totali || 0) + 1 })
          .eq("id", clienteId);
      } else {
        const { data: nuovo, error: errC } = await supabase
          .from("clienti")
          .insert([{ nome_completo: nome.trim(), telefono: telefonoPulito, ordini_totali: 1 }])
          .select()
          .single();
        if (errC) throw errC;
        clienteId = nuovo?.id;
      }

      if (!clienteId) throw new Error("Impossibile registrare il cliente.");

      const { data: ordine, error } = await supabase
        .from("ordini")
        .insert([
          {
            cliente_id: clienteId,
            data_ritiro: dataRitiro,
            fascia_oraria: fascia,
            orario_ritiro: ora,
            note: note.trim(),
            dipendente: "Web-Cliente",
          },
        ])
        .select()
        .single();

      if (error) throw error;

      const dettagli = carrello.map((i) => ({
        ordine_id: ordine.id,
        prodotto_id: i.prodotto.id,
        quantita: i.quantita,
      }));
      await supabase.from("dettagli_ordine").insert(dettagli);

      alert("Ordine inviato! Ti aspettiamo da SenzaGLÙ.");
      setCarrello([]);
      setNome("");
      setTelefono("");
      setOra("");
      setNote("");
      setShowModal(false);
    } catch (e) {
      console.error(e);
      alert("Errore nell'invio. Riprova.");
    } finally {
      setInviando(false);
    }
  };

  const cercaStorico = async () => {
    const telPulito = telefonoStorico.replace(/\s+/g, "");
    if (!telPulito) return;
    setLoadingStorico(true);
    setRicercaEffettuata(true);
    const { data } = await supabase
      .from("ordini")
      .select(`id, data_ritiro, orario_ritiro, note, dettagli_ordine ( quantita, prodotti ( nome, a_peso ) ), clienti!inner(telefono)`)
      .eq("clienti.telefono", telPulito)
      .order("data_ritiro", { ascending: false });

    if (data) setOrdiniStorico(data);
    else setOrdiniStorico([]);
    setLoadingStorico(false);
  };

  const prodottiFiltrati = prodotti.filter((p) =>
    p.nome.toLowerCase().includes(ricerca.toLowerCase())
  );

  return (
    <div className="max-w-2xl mx-auto space-y-6 pb-24">
      <style dangerouslySetInnerHTML={{ __html: "#nav-menu { display: none !important; }" }} />

      <div className="flex bg-white rounded-2xl p-1 shadow-sm border-2 border-[#0F5C35]/10">
        <button onClick={() => setTab("ordina")} className={`flex-1 py-3 rounded-xl font-bold transition ${tab === "ordina" ? "bg-[#0F5C35] text-white shadow-md" : "text-gray-500"}`}>
          Fai un Ordine
        </button>
        <button onClick={() => setTab("storico")} className={`flex-1 py-3 rounded-xl font-bold transition ${tab === "storico" ? "bg-[#0F5C35] text-white shadow-md" : "text-gray-500"}`}>
          I miei Ordini
        </button>
      </div>

      {tab === "ordina" ? (
        <div className="space-y-6 animate-in fade-in duration-500">
          <section className="bg-white p-6 rounded-2xl shadow-lg border-t-8 border-[#FDBE15]">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-6">
              <h2 className="text-2xl font-black text-[#0F5C35]">Scegli i prodotti</h2>
              <input
                type="text"
                placeholder="🔍 Cerca prodotto..."
                value={ricerca}
                onChange={(e) => setRicerca(e.target.value)}
                className="w-full sm:w-56 p-2.5 border-2 border-gray-100 rounded-xl text-sm font-bold outline-none focus:border-[#F17329] bg-gray-50/50"
              />
            </div>

            {categorie.map((cat) => {
              const prodCat = prodottiFiltrati
                .filter((p) => p.categoria === cat)
                .sort((a, b) => a.nome.localeCompare(b.nome));
              if (prodCat.length === 0) return null;

              return (
                <div key={cat} className="mb-8">
                  <h3 className="font-bold text-[#F17329] border-b-2 border-orange-50 mb-4 uppercase text-xs tracking-widest pb-1">{cat}</h3>
                  <div className="space-y-4">
                    {prodCat.map((p) => {
                      const q = ottieniQ(p.id);
                      return (
                        <div key={p.id} className="flex justify-between items-center p-3 rounded-xl bg-gray-50/50 border border-transparent hover:border-[#FDBE15] transition">
                          <div className="flex flex-col">
                            <span className="font-bold text-gray-800">{p.nome}</span>
                            <span className="text-[10px] text-gray-400 font-bold uppercase">{p.a_peso ? "prezzo a peso" : "prezzo a pezzo"}</span>
                          </div>

                          <div className="flex items-center gap-3 bg-white p-1 rounded-full shadow-sm border border-gray-100">
                            <button
                              onClick={() => aggiornaQuantita(p, -1)}
                              className={`w-8 h-8 rounded-full font-black transition ${q > 0 ? "bg-orange-100 text-[#F17329]" : "text-gray-200"}`}
                              disabled={q === 0}
                            >
                              -
                            </button>

                            <span className={`min-w-[40px] text-center font-black ${q > 0 ? "text-[#0F5C35]" : "text-gray-300"}`}>
                              {q}{p.a_peso ? "g" : ""}
                            </span>

                            <button
                              onClick={() => aggiornaQuantita(p, 1)}
                              className="bg-[#0F5C35] text-white w-8 h-8 rounded-full font-black shadow-md active:scale-90 transition"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </section>

          {/* CARRELLO FLUTTUANTE */}
          {carrello.length > 0 && (
            <div className="fixed bottom-6 left-4 right-4 max-w-2xl mx-auto z-40 animate-in slide-in-from-bottom-10">
              <button
                onClick={() => setShowModal(true)}
                className="w-full bg-[#0F5C35] text-white p-4 rounded-2xl shadow-2xl flex justify-between items-center border-b-4 border-black/20 active:translate-y-1 transition"
              >
                <div className="flex items-center gap-3">
                  <span className="bg-[#FDBE15] text-[#0F5C35] w-8 h-8 rounded-lg flex items-center justify-center font-black">
                    {carrello.length}
                  </span>
                  <span className="font-bold tracking-tight">Prodotti selezionati</span>
                </div>
                <span className="font-black uppercase text-sm tracking-widest">Procedi →</span>
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-6 animate-in fade-in duration-500">
          <div className="bg-white p-6 rounded-2xl shadow-lg border-t-8 border-[#0F5C35]">
            <h2 className="text-xl font-bold mb-4">I tuoi ordini</h2>
            <div className="flex gap-2">
              <input
                type="tel"
                value={telefonoStorico}
                onChange={(e) => setTelefonoStorico(e.target.value)}
                placeholder="Tuo numero di cellulare"
                className="flex-1 p-3 border-2 rounded-xl outline-none focus:border-[#FDBE15] font-bold"
              />
              <button onClick={cercaStorico} className="bg-[#0F5C35] text-white px-6 rounded-xl font-bold shadow-md">
                Cerca
              </button>
            </div>
          </div>

          <div className="space-y-4">
            {loadingStorico ? (
              <p className="text-center animate-pulse font-bold text-gray-400">Ricerca in corso...</p>
            ) : ordiniStorico.length === 0 && ricercaEffettuata ? (
              <p className="text-center font-bold text-gray-400">Nessun ordine trovato per questo numero.</p>
            ) : (
              ordiniStorico.map((o) => (
                <div key={o.id} className="bg-white p-5 rounded-2xl shadow-md border-l-8 border-[#FDBE15]">
                  <div className="flex justify-between font-black text-[#0F5C35] mb-3 border-b pb-2 border-gray-50">
                    <span className="uppercase text-xs tracking-tighter">
                      {new Date(o.data_ritiro).toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" })}
                    </span>
                    <span className="text-[#F17329]">ore {o.orario_ritiro}</span>
                  </div>
                  <ul className="space-y-1 mb-3">
                    {o.dettagli_ordine.map((d: any, idx: number) => (
                      <li key={idx} className="text-sm font-bold text-gray-600 flex justify-between">
                        <span>{d.prodotti?.nome}</span>
                        <span className="text-gray-400">{d.quantita}{d.prodotti?.a_peso ? "g" : "x"}</span>
                      </li>
                    ))}
                  </ul>
                  {o.note && <div className="mt-2 text-[11px] bg-orange-50 p-2 rounded-lg italic text-orange-700 font-medium">Nota: {o.note}</div>}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* MODAL PER I DATI DI RITIRO */}
      {showModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in">
          <div className="bg-white rounded-3xl w-full max-w-lg p-8 max-h-[90vh] overflow-y-auto shadow-2xl border-t-8 border-[#FDBE15]">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-black text-[#0F5C35] uppercase tracking-tighter">Dati Ritiro</h2>
              <button onClick={() => setShowModal(false)} className="text-gray-300 hover:text-red-500 font-bold">Chiudi</button>
            </div>

            <div className="grid gap-5">
              <div>
                <label className="text-[10px] font-black uppercase text-gray-400 ml-1">Il tuo nome</label>
                <input type="text" placeholder="Cognome e Nome" value={nome} onChange={(e) => setNome(e.target.value)} className="w-full p-3 border-2 rounded-xl outline-none focus:border-[#F17329] font-bold" />
              </div>

              <div>
                <label className="text-[10px] font-black uppercase text-gray-400 ml-1">Numero di Cellulare</label>
                <input type="tel" placeholder="333 123 4567" value={telefono} onChange={(e) => setTelefono(e.target.value)} className="w-full p-3 border-2 rounded-xl outline-none focus:border-[#F17329] font-bold" />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-black uppercase text-gray-400 ml-1">Giorno</label>
                  <input type="date" value={dataRitiro} onChange={(e) => setDataRitiro(e.target.value)} className="w-full p-3 border-2 rounded-xl outline-none font-bold" />
                </div>
                <div>
                  <label className="text-[10px] font-black uppercase text-gray-400 ml-1">Fascia</label>
                  <select value={fascia} onChange={(e) => setFascia(e.target.value)} className="w-full p-3 border-2 rounded-xl outline-none font-bold bg-white">
                    <option value="Mattina">Mattina</option>
                    <option value="Pomeriggio">Pomeriggio</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-[10px] font-black uppercase text-gray-400 ml-1">Orario indicativo</label>
                <input type="time" value={ora} onChange={(e) => setOra(e.target.value)} className="w-full p-3 border-2 rounded-xl outline-none font-bold" />
              </div>

              <div>
                <label className="text-[10px] font-black uppercase text-gray-400 ml-1">Note (opzionale)</label>
                <textarea placeholder="Eventuali allergie o preferenze..." value={note} onChange={(e) => setNote(e.target.value)} className="w-full p-3 border-2 rounded-xl outline-none focus:border-[#0F5C35] h-20 resize-none text-sm" />
              </div>

              <button
                onClick={inviaOrdine}
                disabled={inviando}
                className="w-full bg-[#F17329] text-white font-black py-4 rounded-2xl text-lg shadow-lg hover:bg-[#d96521] disabled:bg-gray-400 active:scale-95 transition mt-2"
              >
                {inviando ? "Invio in corso..." : "Invia Ordine a SenzaGLÙ"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}