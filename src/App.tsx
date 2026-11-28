import { Route, Routes } from "react-router-dom";

import { Layout } from "./components/Layout";
import { WordSheetProvider } from "./components/WordSheet";
import { AppProvider } from "./lib/app-context";
import { DashboardPage } from "./pages/Dashboard";
import { QuizPage } from "./pages/Quiz";
import { ReviewPage } from "./pages/Review";
import { SettingsPage } from "./pages/Settings";
import { StatsPage } from "./pages/Stats";
import { StudyPage } from "./pages/Study";
import { TutorPage } from "./pages/Tutor";
import { VocabularyPage } from "./pages/Vocabulary";
import { NotFoundPage } from "./pages/NotFound";

export default function App() {
  return (
    <AppProvider>
      <WordSheetProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<DashboardPage />} />
            <Route path="vocabulary" element={<VocabularyPage />} />
            <Route path="study" element={<StudyPage />} />
            <Route path="review" element={<ReviewPage />} />
            <Route path="quiz" element={<QuizPage />} />
            <Route path="stats" element={<StatsPage />} />
            <Route path="tutor" element={<TutorPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </WordSheetProvider>
    </AppProvider>
  );
}
