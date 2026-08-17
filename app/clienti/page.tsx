"use client";

import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";

type Cliente = {
  id: string;
  nome_completo: string;
  telefono: string;
  ordini_totali: number;
  creato_il: string;
};

export default function GestioneClienti() {
  const [clienti, setClienti] = useState<Cliente[]>([]);
  const [ricerca, setRicerca] = useState("");
  const [loading, setLoading] = useState(true);

  // Carica i clienti dal database
  const fetchClienti = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("clienti")
      .select("*")
      // Ordiniamo la lista per mostrare prima i clienti più fedeli
      .order("ordini_totali", { ascending: false });

    if (error) {
      console.error("Errore nel caricamento clienti:", error);
    } else {
      setClienti(data || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchClienti();
  }, []);

  // ==========================================
  // FIX CRITICO: Ricerca Sicura Anti-Crash
  // ==========================================
  const clientiFiltrati = clienti.filter((cliente) => {
    // Salvagente 1: Se il nome è null, usa una stringa vuota ""
    const nomeSicuro = cliente.nome_completo || "";
    // Salvagente 2: Se il telefono è null, usa una stringa vuota ""
    const telefonoSicuro = cliente.telefono || "";
    const termineRicerca = ricerca.toLowerCase();

    return (
      nomeSicuro.toLowerCase().includes(termineRicerca) ||
      telefonoSicuro.includes(termineRicerca)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-black text-gray-800 tracking-tight">Gestione <span className="text-[#0F5C35]">Clienti</span></h1>
          <p className="text-gray-500 mt-1 font-medium text-sm">
            Hai <span className="font-bold text-[#F17329] text-base">{clienti.length}</span> clienti registrati nel database.
          </p>
        </div>
        
        {/* Barra di ricerca aggiornata con lo stile SenzaGLÙ */}
        <div className="w-full md:w-80">
          <input
            type="text"
            placeholder="🔍 Cerca per nome o telefono..."
            value={ricerca}
            onChange={(e) => setRicerca(e.target.value)}
            className="w-full p-3 border-2 border-gray-100 rounded-xl outline-none focus:border-[#F17329] bg-white transition shadow-sm font-bold"
          />
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <p className="text-[#0F5C35] font-black animate-pulse text-lg tracking-widest uppercase">Caricamento rubrica...</p>
        </div>
      ) : clienti.length === 0 ? (
        <div className="bg-white p-8 rounded-2xl shadow-md border-t-8 border-[#FDBE15] text-center">
          <p className="text-xl font-bold text-gray-400">Nessun cliente registrato al momento.</p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden border-t-8 border-[#0F5C35]">
          {/* Intestazione Tabella */}
          <div className="hidden md:grid grid-cols-4 bg-orange-50/50 p-4 border-b-2 border-orange-100 text-xs font-black tracking-widest text-[#F17329] uppercase">
            <div className="col-span-2">Cliente</div>
            <div>Telefono</div>
            <div className="text-center">Ordini Totali</div>
          </div>

          {/* Lista Clienti */}
          <div className="divide-y divide-gray-100">
            {clientiFiltrati.map((cliente) => {
              // Estrai l'iniziale in modo sicuro per evitare crash sui badge
              const iniziale = cliente.nome_completo ? cliente.nome_completo.charAt(0).toUpperCase() : "?";

              return (
                <div key={cliente.id} className="grid grid-cols-1 md:grid-cols-4 p-4 items-center gap-4 hover:bg-orange-50/30 transition">
                  
                  {/* Nome e Badge */}
                  <div className="col-span-2 flex items-center gap-4">
                    <div className="w-12 h-12 rounded-full bg-[#0F5C35] flex items-center justify-center text-[#FDBE15] font-black text-xl shadow-inner flex-shrink-0">
                      {iniziale}
                    </div>
                    <div>
                      <p className="font-black text-gray-800 text-lg uppercase tracking-tight">{cliente.nome_completo || "SCONOSCIUTO"}</p>
                      {cliente.ordini_totali >= 5 && (
                        <span className="text-[10px] bg-[#FDBE15]/20 text-[#d96521] font-black px-2 py-0.5 rounded uppercase tracking-widest border border-[#FDBE15]/50">
                          ⭐ Cliente Fedele
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Telefono */}
                  <div className="text-gray-500 font-bold text-sm">
                    {cliente.telefono || <span className="italic text-gray-300">Nessun numero</span>}
                  </div>

                  {/* Contatore Ordini */}
                  <div className="md:text-center flex justify-between md:block items-center">
                    <span className="md:hidden text-[10px] uppercase font-black text-gray-400">Ordini Totali:</span>
                    <span className="inline-flex items-center justify-center min-w-[2.5rem] px-3 h-8 rounded-lg bg-[#0F5C35] text-white font-black text-sm shadow-sm">
                      {cliente.ordini_totali || 0}
                    </span>
                  </div>

                </div>
              );
            })}
            
            {clientiFiltrati.length === 0 && (
              <div className="p-10 text-center">
                <p className="font-bold text-gray-400 text-lg">Nessun cliente trovato con la ricerca "{ricerca}".</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}