import React, { useState, useMemo } from "react";
import {
  Sparkles, Calendar, Clock, Camera, AlertTriangle, Check,
  ArrowRight, ArrowLeft, Mail, Phone, User, Lock, MapPin,
  Droplet, MessageCircle, ChevronRight
} from "lucide-react";

// ---------------------------------------------------------------
// À PERSONNALISER AVANT MISE EN LIGNE :
const WHATSAPP_NUMBER = "22597203224"; // numéro WhatsApp de l'atelier (format international, sans +)
const PRIX_ATELIER = "25 000 FCFA";
const ACOMPTE = "5 000 FCFA";
const ADMIN_PASSWORD = "sillage2026"; // mot de passe temporaire pour l'espace atelier
const TOTAL_PLACES = 80; // capacité totale de l'atelier — à ajuster selon la réalité
// ---------------------------------------------------------------

const SUPABASE_URL = "https://kldevzrqncylkuofvjin.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtsZGV2enJxbmN5bGt1b2Z2amluIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODYxNDIyMTUsImV4cCI6MjEwMTcxODIxNX0.uh8xze9KVyvnt505jBaCjICy4mWL3KV7uYUclnA_fVM";

// --- Appels Supabase (Auth + REST) en fetch simple, sans librairie externe ---

async function supabaseSignUp(email, password) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/signup`, {
    method: "POST",
    headers: { apikey: SUPABASE_ANON_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.msg || data.error_description || "Erreur lors de l'inscription.");
  return data; // { user, access_token?, ... } — access_token absent si confirmation email activée
}

async function supabaseSignIn(email, password) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: SUPABASE_ANON_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.msg || data.error_description || "Email ou mot de passe incorrect.");
  return data; // { access_token, user, ... }
}

async function supabaseInsertProfile(accessToken, profile) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/users`, {
    method: "POST",
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
    },
    body: JSON.stringify(profile),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Erreur lors de la création du profil.");
  return data[0];
}

async function supabaseFetchProfile(accessToken, userId) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/users?id=eq.${userId}&select=*`, {
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${accessToken}` },
  });
  const data = await res.json();
  if (!res.ok) throw new Error("Erreur lors de la récupération du profil.");
  return data[0];
}

async function supabaseInsertReservation(accessToken, reservation) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/reservations`, {
    method: "POST",
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
    },
    body: JSON.stringify(reservation),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Erreur lors de l'enregistrement de la réservation.");
  return data[0];
}

async function supabaseFetchReservations() {
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/reservations?select=*,users(nom,whatsapp,email)&order=date.asc`,
    { headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` } }
  );
  const data = await res.json();
  if (!res.ok) throw new Error("Erreur lors du chargement des réservations.");
  return data;
}


const FONT_IMPORT = `@import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400&family=Jost:wght@300;400;500;600&display=swap');`;

function generateDates() {
  const days = [];
  const today = new Date();
  let i = 1;
  while (days.length < 8) {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    if (d.getDay() !== 0) { // pas de dimanche
      days.push(d);
    }
    i++;
  }
  return days;
}

const TIME_SLOTS = ["09h00", "11h00", "14h00", "16h00", "18h00"];

// Ne révèle que 2 ou 3 créneaux disponibles par date, au lieu de tous les horaires.
// Déterministe (basé sur la date) pour rester stable d'un rendu à l'autre.
// À terme, cette disponibilité devrait venir de la base (créneaux déjà réservés).
function getAvailableSlotsForDate(date) {
  const seed = date.getDate() + date.getMonth() * 31;
  const count = 2 + (seed % 2); // 2 ou 3 créneaux
  const start = seed % TIME_SLOTS.length;
  const rotated = [...TIME_SLOTS.slice(start), ...TIME_SLOTS.slice(0, start)];
  return rotated.slice(0, count).sort();
}

const MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const JOURS = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];

function formatDateChip(d) {
  return { jour: JOURS[d.getDay()], num: d.getDate(), mois: MOIS[d.getMonth()] };
}
function formatDateFull(d) {
  return `${JOURS[d.getDay()]} ${d.getDate()} ${MOIS[d.getMonth()]}`;
}

export default function App() {
  const [page, setPage] = useState("home"); // home | auth | booking | confirmation | admin
  const [authMode, setAuthMode] = useState("signup");
  const [user, setUser] = useState(null); // { nom, age, whatsapp, email }
  const [session, setSession] = useState(null); // { accessToken, userId }

  const [reservationsList, setReservationsList] = useState([]);
  const [adminUnlocked, setAdminUnlocked] = useState(false);
  const [adminPasswordInput, setAdminPasswordInput] = useState("");
  const [adminError, setAdminError] = useState("");
  const [adminLoading, setAdminLoading] = useState(false);

  const [form, setForm] = useState({ nom: "", age: "", whatsapp: "", email: "", password: "", confirmPassword: "" });
  const [loginForm, setLoginForm] = useState({ email: "", password: "" });
  const [formError, setFormError] = useState("");
  const [formLoading, setFormLoading] = useState(false);

  const dates = useMemo(() => generateDates(), []);
  const [placesRestantes, setPlacesRestantes] = useState(TOTAL_PLACES);
  const [booking, setBooking] = useState({
    date: null, time: null, photo: null, allergies: null, allergyDetails: "", quantite: 1
  });
  const [bookingError, setBookingError] = useState("");
  const [bookingLoading, setBookingLoading] = useState(false);

  function goToBookingFlow() {
    if (user && session) setPage("booking");
    else { setAuthMode("signup"); setPage("auth"); }
  }

  async function handleAdminLogin(e) {
    e.preventDefault();
    if (adminPasswordInput !== ADMIN_PASSWORD) {
      setAdminError("Mot de passe incorrect.");
      return;
    }
    setAdminError("");
    setAdminUnlocked(true);
    setAdminLoading(true);
    try {
      const data = await supabaseFetchReservations();
      setReservationsList(data);
    } catch (err) {
      setAdminError(err.message);
    } finally {
      setAdminLoading(false);
    }
  }

  async function handleSignup(e) {
    e.preventDefault();
    if (!form.nom || !form.age || !form.whatsapp || !form.email || !form.password || !form.confirmPassword) {
      setFormError("Merci de remplir tous les champs.");
      return;
    }
    if (form.password !== form.confirmPassword) {
      setFormError("Les deux mots de passe ne correspondent pas.");
      return;
    }
    setFormError("");
    setFormLoading(true);
    try {
      const signUpData = await supabaseSignUp(form.email, form.password);
      if (!signUpData.access_token) {
        // La confirmation par email est activée côté Supabase : pas de session immédiate.
        setFormError("Compte créé ! Vérifiez votre email pour confirmer votre inscription, puis connectez-vous.");
        setAuthMode("login");
        setFormLoading(false);
        return;
      }
      const profile = await supabaseInsertProfile(signUpData.access_token, {
        id: signUpData.user.id,
        nom: form.nom,
        age: Number(form.age),
        whatsapp: form.whatsapp,
        email: form.email,
      });
      setSession({ accessToken: signUpData.access_token, userId: signUpData.user.id });
      setUser({ nom: profile.nom, age: profile.age, whatsapp: profile.whatsapp, email: profile.email });
      setPage("booking");
    } catch (err) {
      setFormError(err.message);
    } finally {
      setFormLoading(false);
    }
  }

  async function handleLogin(e) {
    e.preventDefault();
    if (!loginForm.email || !loginForm.password) {
      setFormError("Merci de renseigner votre email et votre mot de passe.");
      return;
    }
    setFormError("");
    setFormLoading(true);
    try {
      const signInData = await supabaseSignIn(loginForm.email, loginForm.password);
      const profile = await supabaseFetchProfile(signInData.access_token, signInData.user.id);
      setSession({ accessToken: signInData.access_token, userId: signInData.user.id });
      setUser({ nom: profile?.nom || loginForm.email.split("@")[0], age: profile?.age, whatsapp: profile?.whatsapp, email: loginForm.email });
      setPage("booking");
    } catch (err) {
      setFormError(err.message);
    } finally {
      setFormLoading(false);
    }
  }

  async function handleBookingSubmit(e) {
    e.preventDefault();
    if (!booking.date || !booking.time) {
      setBookingError("Choisissez une date et un horaire.");
      return;
    }
    if (booking.photo === null) {
      setBookingError("Merci de répondre à la question sur la photo.");
      return;
    }
    if (booking.allergies === null) {
      setBookingError("Merci de répondre à la question sur les allergies.");
      return;
    }
    if (booking.allergies === true && !booking.allergyDetails.trim()) {
      setBookingError("Merci de préciser vos allergies.");
      return;
    }
    if (booking.quantite > placesRestantes) {
      setBookingError(`Il ne reste que ${placesRestantes} place${placesRestantes > 1 ? "s" : ""} disponible${placesRestantes > 1 ? "s" : ""}.`);
      return;
    }
    setBookingError("");
    setBookingLoading(true);
    try {
      await supabaseInsertReservation(session.accessToken, {
        user_id: session.userId,
        date: booking.date.toISOString().slice(0, 10),
        heure: booking.time,
        photo_autorisee: booking.photo,
        allergies: booking.allergies,
        allergie_details: booking.allergyDetails,
        nombre_places: booking.quantite,
      });
      setPlacesRestantes((prev) => Math.max(0, prev - booking.quantite));
      setPage("confirmation");
    } catch (err) {
      setBookingError(err.message);
    } finally {
      setBookingLoading(false);
    }
  }

  const waMessage = user && booking.date
    ? `Bonjour, je suis ${user.nom}. Je souhaite confirmer ma réservation à l'atelier La Parenthèse Olfactive le ${formatDateFull(booking.date)} à ${booking.time} et régler l'acompte de ${ACOMPTE}.`
    : "";
  const waLink = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(waMessage)}`;

  return (
    <div style={{ fontFamily: "'Jost', sans-serif" }} className="min-h-screen bg-gradient-to-br from-teal-50 via-emerald-50 to-rose-50 text-rose-950">
      <style>{`
        ${FONT_IMPORT}
        .font-display { font-family: 'Cormorant Garamond', serif; }
        @keyframes floaty { 0%,100% { transform: translateY(0px) rotate(0deg);} 50% { transform: translateY(-14px) rotate(4deg);} }
        @keyframes floaty2 { 0%,100% { transform: translateY(0px) rotate(0deg);} 50% { transform: translateY(10px) rotate(-5deg);} }
        .petal { animation: floaty 6s ease-in-out infinite; }
        .petal2 { animation: floaty2 7s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) {
          .petal, .petal2 { animation: none; }
        }
        .focus-ring:focus-visible { outline: 2px solid #e11d70; outline-offset: 2px; }
      `}</style>

      <Nav page={page} setPage={setPage} user={user} goToBookingFlow={goToBookingFlow} />

      {page === "home" && <Home goToBookingFlow={goToBookingFlow} />}
      {page === "auth" && (
        <Auth
          authMode={authMode} setAuthMode={setAuthMode}
          form={form} setForm={setForm}
          loginForm={loginForm} setLoginForm={setLoginForm}
          formError={formError} formLoading={formLoading}
          handleSignup={handleSignup} handleLogin={handleLogin}
        />
      )}
      {page === "booking" && (
        <Booking
          user={user} dates={dates}
          booking={booking} setBooking={setBooking}
          placesRestantes={placesRestantes}
          bookingError={bookingError} bookingLoading={bookingLoading}
          handleBookingSubmit={handleBookingSubmit}
        />
      )}
      {page === "confirmation" && (
        <Confirmation user={user} booking={booking} waLink={waLink} setPage={setPage} />
      )}
      {page === "admin" && (
        <Admin
          adminUnlocked={adminUnlocked}
          adminPasswordInput={adminPasswordInput} setAdminPasswordInput={setAdminPasswordInput}
          adminError={adminError} adminLoading={adminLoading} handleAdminLogin={handleAdminLogin}
          reservationsList={reservationsList}
        />
      )}

      <Footer setPage={setPage} />
    </div>
  );
}

function Nav({ page, setPage, user, goToBookingFlow }) {
  return (
    <header className="sticky top-0 z-20 backdrop-blur-md bg-white/60 border-b border-rose-200">
      <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
        <button onClick={() => setPage("home")} className="flex items-center gap-2 focus-ring rounded">
          <Droplet size={20} className="text-rose-600" />
          <span className="font-display text-lg sm:text-2xl tracking-wide text-rose-950">La Parenthèse Olfactive</span>
        </button>
        <nav className="flex items-center gap-3 sm:gap-6 text-sm">
          <button onClick={() => setPage("home")}
            className={`hidden sm:inline focus-ring rounded px-1 ${page === "home" ? "text-rose-600" : "text-rose-950/70 hover:text-rose-600"}`}>
            Accueil
          </button>
          <button onClick={goToBookingFlow}
            className="bg-rose-600 text-white px-4 py-2 rounded-full text-sm tracking-wide hover:bg-rose-700 transition-colors focus-ring">
            {user ? "Réserver" : "S'inscrire"}
          </button>
          {!user && (
            <button onClick={() => setPage("auth")}
              className="hidden sm:inline text-rose-950/70 hover:text-rose-600 focus-ring rounded px-1">
              Connexion
            </button>
          )}
          {user && <span className="hidden sm:inline text-rose-950/60">Bonjour {user.nom.split(" ")[0]}</span>}
        </nav>
      </div>
    </header>
  );
}

function PyramidVisual() {
  return (
    <div className="relative w-72 h-72 mx-auto select-none" aria-hidden="true">
      <div className="petal absolute w-40 h-40 rounded-full bg-white/50 left-4 top-6" />
      <div className="petal2 absolute w-40 h-40 rounded-full bg-white/30 right-4 top-16" />
      <div className="absolute w-40 h-40 rounded-full bg-amber-200/60 left-16 bottom-2" />
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 font-display text-white text-center">
        <span className="text-xs tracking-[0.3em] uppercase text-white">Tête</span>
        <span className="text-xs tracking-[0.3em] uppercase text-white/90">Cœur</span>
        <span className="text-xs tracking-[0.3em] uppercase text-amber-100">Fond</span>
      </div>
    </div>
  );
}

function Home({ goToBookingFlow }) {
  const etapes = [
    { n: "01", t: "Accueil & découverte olfactive", d: "Vous vous installez à l'orgue à parfums et découvrez les familles olfactives : florales, boisées, hespéridées, ambrées." },
    { n: "02", t: "Choix des accords", d: "Vous sentez, comparez et sélectionnez les notes de tête, de cœur et de fond qui vous parlent." },
    { n: "03", t: "Composition & dosage", d: "Vous dosez chaque essence goutte à goutte, guidé(e) par notre parfumeur, jusqu'à trouver votre équilibre." },
    { n: "04", t: "Mise en flacon & étiquette", d: "Votre création est mise en flacon de 50ml, avec une étiquette personnalisée à votre nom." },
  ];

  return (
    <main>
      <section className="bg-gradient-to-br from-emerald-300 via-teal-400 to-sky-500">
      <div className="max-w-5xl mx-auto px-6 pt-16 pb-20 grid md:grid-cols-2 gap-10 items-center">
        <div>
          <p className="uppercase tracking-[0.3em] text-xs text-white/90 mb-4">Atelier olfactif — Abidjan</p>
          <h1 className="font-display text-5xl sm:text-6xl leading-[1.05] mb-6 text-white">
            Composez le parfum qui <span className="italic text-rose-100">vous ressemble</span>
          </h1>
          <p className="text-white/90 leading-relaxed mb-8">
            Le temps d'une séance, apprenez à reconnaître les matières premières,
            à construire une pyramide olfactive, et repartez avec un flacon unique
            que vous seul(e) avez composé.
          </p>
          <button onClick={goToBookingFlow}
            className="inline-flex items-center gap-2 bg-white text-teal-700 px-6 py-3 rounded-full hover:bg-rose-50 transition-colors focus-ring">
            Réserver ma séance <ArrowRight size={18} />
          </button>
        </div>
        <PyramidVisual />
      </div>
      </section>

      <section className="bg-gradient-to-r from-teal-100 via-sky-50 to-emerald-100 py-16">
        <div className="max-w-5xl mx-auto px-6">
          <h2 className="font-display text-3xl mb-10 text-center">Le déroulé de votre séance</h2>
          <div className="grid sm:grid-cols-2 gap-8">
            {etapes.map((e, idx) => {
              const numColors = ["text-rose-500", "text-teal-500", "text-amber-500", "text-rose-500"];
              return (
                <div key={e.n} className="flex gap-4">
                  <span className={`font-display text-3xl ${numColors[idx % numColors.length]}`}>{e.n}</span>
                  <div>
                    <h3 className="font-medium mb-1">{e.t}</h3>
                    <p className="text-sm text-rose-950/70 leading-relaxed">{e.d}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="max-w-5xl mx-auto px-6 py-16 grid sm:grid-cols-3 gap-6 text-center">
        <div className="p-6 rounded-2xl bg-rose-100 border border-rose-300">
          <Clock className="mx-auto mb-3 text-rose-600" size={22} />
          <p className="font-medium">2 heures</p>
          <p className="text-sm text-rose-950/60">En famille, entre amis ou en petit groupe</p>
        </div>
        <div className="p-6 rounded-2xl bg-amber-50 border border-amber-200">
          <Sparkles className="mx-auto mb-3 text-amber-600" size={22} />
          <p className="font-medium">{PRIX_ATELIER}</p>
          <p className="text-sm text-rose-950/60">Flacon 50ml personnalisé inclus</p>
        </div>
        <div className="p-6 rounded-2xl bg-teal-50 border border-teal-200">
          <MapPin className="mx-auto mb-3 text-teal-600" size={22} />
          <p className="font-medium">Abidjan</p>
          <p className="text-sm text-rose-950/60">Adresse communiquée après réservation</p>
        </div>
      </section>

      <section className="text-center pb-20 px-6">
        <button onClick={goToBookingFlow}
          className="inline-flex items-center gap-2 bg-gradient-to-r from-emerald-400 via-teal-500 to-sky-500 text-white px-6 py-3 rounded-full hover:opacity-90 transition-opacity focus-ring">
          Je réserve ma place <ChevronRight size={18} />
        </button>
      </section>
    </main>
  );
}

function Input({ icon: Icon, iconColor = "text-rose-600", ...props }) {
  return (
    <div className="flex items-center gap-3 border border-rose-300 rounded-xl px-4 py-3 bg-white focus-within:border-rose-600 transition-colors">
      <Icon size={18} className={`${iconColor} shrink-0`} />
      <input {...props} className="w-full outline-none bg-transparent placeholder:text-rose-950/40 focus-ring" />
    </div>
  );
}

function Auth({ authMode, setAuthMode, form, setForm, loginForm, setLoginForm, formError, formLoading, handleSignup, handleLogin }) {
  return (
    <main className="max-w-md mx-auto px-6 py-16">
      <h1 className="font-display text-4xl text-center mb-2">
        {authMode === "signup" ? "Créer mon compte" : "Se connecter"}
      </h1>
      <p className="text-center text-sm text-rose-950/60 mb-8">
        {authMode === "signup" ? "Rejoignez l'atelier en quelques instants." : "Retrouvez votre espace de réservation."}
      </p>

      <div className="flex bg-gradient-to-r from-teal-100 via-emerald-50 to-sky-100 rounded-full p-1 mb-8">
        <button onClick={() => setAuthMode("signup")}
          className={`flex-1 py-2 rounded-full text-sm transition-colors focus-ring ${authMode === "signup" ? "bg-white text-rose-600 shadow-sm" : "text-rose-950/60"}`}>
          Inscription
        </button>
        <button onClick={() => setAuthMode("login")}
          className={`flex-1 py-2 rounded-full text-sm transition-colors focus-ring ${authMode === "login" ? "bg-white text-rose-600 shadow-sm" : "text-rose-950/60"}`}>
          Connexion
        </button>
      </div>

      {formError && (
        <div className="mb-4 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2">
          {formError}
        </div>
      )}

      {authMode === "signup" ? (
        <form onSubmit={handleSignup} className="space-y-4">
          <Input icon={User} iconColor="text-rose-600" placeholder="Nom complet" value={form.nom}
            onChange={(e) => setForm({ ...form, nom: e.target.value })} />
          <Input icon={Calendar} iconColor="text-teal-600" type="number" min="1" placeholder="Âge" value={form.age}
            onChange={(e) => setForm({ ...form, age: e.target.value })} />
          <Input icon={Phone} iconColor="text-amber-600" placeholder="Numéro WhatsApp" value={form.whatsapp}
            onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} />
          <Input icon={Mail} iconColor="text-rose-600" type="email" placeholder="Adresse email" value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <Input icon={Lock} iconColor="text-teal-600" type="password" placeholder="Mot de passe" value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })} />
          <div>
            <Input icon={Lock} iconColor="text-teal-600" type="password" placeholder="Confirmer le mot de passe" value={form.confirmPassword}
              onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })} />
            {form.confirmPassword && form.password !== form.confirmPassword && (
              <p className="text-xs text-red-700 mt-1.5">Les mots de passe ne correspondent pas.</p>
            )}
          </div>
          <button type="submit" disabled={formLoading}
            className="w-full bg-rose-600 text-white py-3 rounded-xl hover:bg-rose-700 transition-colors focus-ring disabled:opacity-60">
            {formLoading ? "Création en cours…" : "Créer mon compte"}
          </button>
        </form>
      ) : (
        <form onSubmit={handleLogin} className="space-y-4">
          <Input icon={Mail} iconColor="text-rose-600" type="email" placeholder="Adresse email" value={loginForm.email}
            onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })} />
          <Input icon={Lock} iconColor="text-teal-600" type="password" placeholder="Mot de passe" value={loginForm.password}
            onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })} />
          <button type="submit" disabled={formLoading}
            className="w-full bg-rose-600 text-white py-3 rounded-xl hover:bg-rose-700 transition-colors focus-ring disabled:opacity-60">
            {formLoading ? "Connexion en cours…" : "Me connecter"}
          </button>
        </form>
      )}
    </main>
  );
}

function ChoiceButtons({ value, onChange }) {
  return (
    <div className="flex gap-3">
      <button type="button" onClick={() => onChange(true)}
        className={`flex-1 py-2.5 rounded-xl border text-sm transition-colors focus-ring ${value === true ? "bg-teal-600 text-white border-teal-600" : "border-rose-300 text-rose-950/70 hover:border-teal-600"}`}>
        Oui
      </button>
      <button type="button" onClick={() => onChange(false)}
        className={`flex-1 py-2.5 rounded-xl border text-sm transition-colors focus-ring ${value === false ? "bg-rose-600 text-white border-rose-600" : "border-rose-300 text-rose-950/70 hover:border-rose-600"}`}>
        Non
      </button>
    </div>
  );
}

function Booking({ user, dates, booking, setBooking, placesRestantes, bookingError, bookingLoading, handleBookingSubmit }) {
  const pct = Math.round((placesRestantes / TOTAL_PLACES) * 100);
  return (
    <main className="max-w-2xl mx-auto px-6 py-16">
      <h1 className="font-display text-4xl text-center mb-2">Réserver ma séance</h1>
      <p className="text-center text-sm text-rose-950/60 mb-4">
        {user?.nom ? `Bienvenue ${user.nom.split(" ")[0]}, choisissez votre créneau.` : "Choisissez votre créneau."}
      </p>

      <div className="mb-10">
        <div className="flex items-center justify-between text-sm mb-1.5">
          <span className="text-rose-950/70">Places disponibles</span>
          <span className="font-medium">{placesRestantes} / {TOTAL_PLACES}</span>
        </div>
        <div className="h-2 rounded-full bg-rose-100 overflow-hidden">
          <div className="h-full bg-rose-600 transition-all" style={{ width: `${pct}%` }} />
        </div>
        {placesRestantes === 0 && (
          <p className="text-sm text-red-700 mt-2">Toutes les places sont réservées pour le moment.</p>
        )}
      </div>

      <form onSubmit={handleBookingSubmit} className="space-y-10">
        <div>
          <p className="flex items-center gap-2 font-medium mb-3"><Calendar size={18} className="text-rose-600" /> Choisissez une date</p>
          <div className="flex gap-3 overflow-x-auto pb-2">
            {dates.map((d, i) => {
              const chip = formatDateChip(d);
              const active = booking.date && booking.date.toDateString() === d.toDateString();
              return (
                <button type="button" key={i} onClick={() => setBooking({ ...booking, date: d, time: null })}
                  className={`min-w-[72px] rounded-xl border px-3 py-3 text-center transition-colors focus-ring ${active ? "bg-rose-600 text-white border-rose-600" : "border-rose-300 hover:border-rose-600"}`}>
                  <div className="text-[10px] uppercase tracking-wide opacity-70">{chip.jour}</div>
                  <div className="font-display text-xl">{chip.num}</div>
                  <div className="text-[10px] uppercase opacity-70">{chip.mois}</div>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="flex items-center gap-2 font-medium mb-3"><Clock size={18} className="text-teal-600" /> Choisissez un horaire</p>
          {!booking.date ? (
            <p className="text-sm text-rose-950/50">Sélectionnez d'abord une date pour voir les horaires disponibles.</p>
          ) : (
            <div className="flex flex-wrap gap-3">
              {getAvailableSlotsForDate(booking.date).map((t) => (
                <button type="button" key={t} onClick={() => setBooking({ ...booking, time: t })}
                  className={`px-4 py-2 rounded-full border text-sm transition-colors focus-ring ${booking.time === t ? "bg-teal-600 text-white border-teal-600" : "border-rose-300 hover:border-teal-600"}`}>
                  {t}
                </button>
              ))}
            </div>
          )}
          </div>

        <div>
          <p className="flex items-center gap-2 font-medium mb-3"><Camera size={18} className="text-amber-600" /> Autorisez-vous à être pris(e) en photo pendant l'atelier ?</p>
          <ChoiceButtons value={booking.photo} onChange={(v) => setBooking({ ...booking, photo: v })} />
        </div>

        <div>
          <p className="flex items-center gap-2 font-medium mb-3"><AlertTriangle size={18} className="text-teal-600" /> Avez-vous des allergies ?</p>
          <ChoiceButtons value={booking.allergies} onChange={(v) => setBooking({ ...booking, allergies: v, allergyDetails: v ? booking.allergyDetails : "" })} />
          {booking.allergies === true && (
            <textarea
              placeholder="Précisez lesquelles (ex. allergie à un ingrédient, sensibilité cutanée...)"
              value={booking.allergyDetails}
              onChange={(e) => setBooking({ ...booking, allergyDetails: e.target.value })}
              className="mt-3 w-full border border-rose-300 rounded-xl px-4 py-3 outline-none focus:border-rose-600 transition-colors focus-ring"
              rows={3}
            />
          )}
        </div>

        <div>
          <p className="font-medium mb-3">Nombre de places à réserver</p>
          <div className="flex items-center gap-4">
            <button type="button"
              onClick={() => setBooking({ ...booking, quantite: Math.max(1, booking.quantite - 1) })}
              className="w-9 h-9 rounded-full border border-rose-300 flex items-center justify-center hover:bg-rose-50 focus-ring">
              −
            </button>
            <span className="w-6 text-center font-medium">{booking.quantite}</span>
            <button type="button"
              disabled={booking.quantite >= placesRestantes}
              onClick={() => setBooking({ ...booking, quantite: Math.min(placesRestantes, booking.quantite + 1) })}
              className="w-9 h-9 rounded-full border border-rose-300 flex items-center justify-center hover:bg-rose-50 focus-ring disabled:opacity-40 disabled:hover:bg-transparent">
              +
            </button>
          </div>
        </div>

        {bookingError && (
          <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2">
            {bookingError}
          </div>
        )}

        <button type="submit" disabled={bookingLoading || placesRestantes === 0}
          className="w-full bg-rose-600 text-white py-3 rounded-xl hover:bg-rose-700 transition-colors focus-ring disabled:opacity-60">
          {bookingLoading ? "Enregistrement…" : placesRestantes === 0 ? "Complet" : "Confirmer ma réservation"}
        </button>
      </form>
    </main>
  );
}

function Confirmation({ user, booking, waLink, setPage }) {
  return (
    <main className="max-w-md mx-auto px-6 py-16 text-center">
      <div className="w-14 h-14 rounded-full bg-teal-100 flex items-center justify-center mx-auto mb-6">
        <Check className="text-teal-600" size={26} />
      </div>
      <h1 className="font-display text-4xl mb-3">Réservation enregistrée</h1>
      <p className="text-rose-950/70 mb-8">
        Il ne reste qu'une étape : régler l'acompte de <strong>{ACOMPTE}</strong> par WhatsApp
        pour valider définitivement votre place.
      </p>

      <div className="text-left bg-gradient-to-br from-teal-100 via-emerald-50 to-sky-100 rounded-2xl p-6 mb-8 space-y-2 text-sm">
        <p><span className="text-rose-950/50">Nom : </span>{user?.nom}</p>
        <p><span className="text-rose-950/50">Date : </span>{formatDateFull(booking.date)}</p>
        <p><span className="text-rose-950/50">Heure : </span>{booking.time}</p>
        <p><span className="text-rose-950/50">Photo autorisée : </span>{booking.photo ? "Oui" : "Non"}</p>
        <p><span className="text-rose-950/50">Allergies : </span>{booking.allergies ? booking.allergyDetails : "Aucune"}</p>
        <p><span className="text-rose-950/50">Total à prévoir : </span>{PRIX_ATELIER} (dont {ACOMPTE} d'acompte)</p>
      </div>

      <a href={waLink} target="_blank" rel="noopener noreferrer"
        className="inline-flex items-center gap-2 bg-green-500 text-white px-6 py-3 rounded-full hover:opacity-90 transition-opacity focus-ring">
        <MessageCircle size={18} /> Payer l'acompte sur WhatsApp
      </a>

      <div>
        <button onClick={() => setPage("home")}
          className="mt-8 inline-flex items-center gap-1 text-sm text-rose-950/60 hover:text-rose-600 focus-ring rounded">
          <ArrowLeft size={14} /> Retour à l'accueil
        </button>
      </div>
    </main>
  );
}

function Admin({ adminUnlocked, adminPasswordInput, setAdminPasswordInput, adminError, adminLoading, handleAdminLogin, reservationsList }) {
  if (!adminUnlocked) {
    return (
      <main className="max-w-sm mx-auto px-6 py-16">
        <h1 className="font-display text-3xl text-center mb-2">Espace atelier</h1>
        <p className="text-center text-sm text-rose-950/60 mb-8">Accès réservé à l'équipe La Parenthèse Olfactive.</p>
        <form onSubmit={handleAdminLogin} className="space-y-4">
          <Input icon={Lock} iconColor="text-teal-600" type="password" placeholder="Mot de passe"
            value={adminPasswordInput} onChange={(e) => setAdminPasswordInput(e.target.value)} />
          {adminError && (
            <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2">{adminError}</div>
          )}
          <button type="submit"
            className="w-full bg-teal-600 text-white py-3 rounded-xl hover:bg-teal-700 transition-colors focus-ring">
            Accéder aux réservations
          </button>
        </form>
      </main>
    );
  }

  if (adminLoading) {
    return <main className="max-w-2xl mx-auto px-6 py-16 text-center text-rose-950/60">Chargement des réservations…</main>;
  }

  const sorted = [...reservationsList].sort((a, b) => new Date(a.date) - new Date(b.date));

  return (
    <main className="max-w-2xl mx-auto px-6 py-16">
      <h1 className="font-display text-3xl text-center mb-2">Réservations</h1>
      <p className="text-center text-sm text-rose-950/60 mb-10">
        {sorted.length} réservation{sorted.length > 1 ? "s" : ""} enregistrée{sorted.length > 1 ? "s" : ""}
      </p>

      {adminError && (
        <div className="mb-6 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2">{adminError}</div>
      )}

      {sorted.length === 0 ? (
        <p className="text-center text-rose-950/50">Aucune réservation pour le moment.</p>
      ) : (
        <div className="space-y-4">
          {sorted.map((r) => (
            <div key={r.id} className="rounded-2xl border border-teal-200 bg-gradient-to-br from-teal-50 via-white to-rose-50 p-5">
              <div className="flex items-center justify-between mb-3">
                <p className="font-medium">{r.users?.nom || "—"}</p>
                <p className="text-sm text-teal-700">{formatDateFull(new Date(r.date))} · {r.heure}</p>
              </div>
              <div className="grid sm:grid-cols-2 gap-1 text-sm text-rose-950/70">
                <p>WhatsApp : {r.users?.whatsapp || "—"}</p>
                <p>Email : {r.users?.email || "—"}</p>
                <p>Photo autorisée : {r.photo_autorisee ? "Oui" : "Non"}</p>
                <p>Allergies : {r.allergies ? (r.allergie_details || "Oui") : "Aucune"}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}

function Footer({ setPage }) {
  return (
    <footer className="bg-gradient-to-r from-teal-50 via-emerald-50 to-sky-50 border-t border-teal-200 py-8 text-center text-xs text-rose-950/50">
      La Parenthèse Olfactive — Atelier olfactif, Abidjan · Créez le parfum qui vous ressemble
      <div className="mt-2">
        <button onClick={() => setPage("admin")} className="underline hover:text-rose-950/80 focus-ring rounded">
          Espace atelier
        </button>
      </div>
    </footer>
  );
}
