import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import Home from './pages/Home';
import DrugList from './pages/DrugList';
import DrugDetail from './pages/DrugDetail';
import NotFound from './pages/NotFound';
import { ClinicalNoteDraftProvider } from './clinical-note/draft';
import { IndividualRouteGuard } from './components/IndividualRouteGuard';

const Calculator = lazy(() => import('./pages/Calculator'));
const Settings = lazy(() => import('./pages/Settings'));
const About = lazy(() => import('./pages/About'));
const ClinicalNote = lazy(() => import('./pages/ClinicalNote'));
const Fast = lazy(() => import('./pages/Fast'));
const ClinicalGuides = lazy(() => import('./pages/ClinicalGuides'));
const ClinicalLibrary = lazy(() => import('./pages/ClinicalLibrary'));
const PediatricOutpatient = lazy(() => import('./pages/PediatricOutpatient'));
const Procedures = lazy(() => import('./pages/Procedures'));
const ClinicalScores = lazy(() => import('./pages/ClinicalScores'));
const AcuteMedications = lazy(() => import('./pages/AcuteMedications'));
const AdultTreatmentPlans = lazy(() => import('./pages/AdultTreatmentPlans'));
const DirectAccess = lazy(() => import('./pages/DirectAccess'));
const InsulinUci = lazy(() => import('./pages/InsulinUci'));
const BloodGas = lazy(() => import('./pages/BloodGas'));
const Corticosteroids = lazy(() => import('./pages/Corticosteroids'));
const T06Lab = lazy(() => import('./t06/T06Lab'));

export default function App() {
  return (
    <ClinicalNoteDraftProvider><IndividualRouteGuard>{location => <Suspense fallback={<div className="p-8 text-center text-muted">…</div>}>
      <Routes location={location}>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="drugs" element={<DrugList />} />
          <Route path="drugs/:id" element={<DrugDetail />} />
          <Route path="calculator" element={<Calculator />} />
          <Route path="acute-medications" element={<AcuteMedications />} />
          <Route path="treatment-plans" element={import.meta.env.DEV ? <AdultTreatmentPlans /> : <section className="space-y-2" aria-labelledby="treatment-plan-access">
            <h1 id="treatment-plan-access" className="text-2xl font-bold">Planes de tratamiento</h1>
            <p data-testid="treatment-plans-simulation-only">Visor de propuestas disponible únicamente en evaluación local. No habilita uso clínico.</p>
          </section>} />
          <Route path="direct-access" element={<DirectAccess />} />
          <Route path="corticosteroids" element={<Corticosteroids />} />
          <Route path="insulin-uci" element={<InsulinUci />} />
          <Route path="scores" element={<ClinicalScores />} />
          <Route path="pediatrics" element={<PediatricOutpatient />} />
          <Route path="procedures" element={<Procedures />} />
          <Route path="procedures/:id" element={<Procedures />} />
          <Route path="fast" element={<Fast />} />
          <Route path="clinical-note" element={<ClinicalNote />} />
          <Route path="blood-gas" element={<BloodGas />} />
          <Route path="t06-lab" element={<T06Lab />} />
          <Route path="clinical" element={<ClinicalLibrary />} />
          <Route path="clinical/:id" element={<ClinicalLibrary />} />
          <Route path="guides" element={<ClinicalGuides />} />
          <Route path="guides/:id" element={<ClinicalGuides />} />
          <Route path="settings" element={<Settings />} />
          <Route path="about" element={<About />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </Suspense>}</IndividualRouteGuard></ClinicalNoteDraftProvider>
  );
}
