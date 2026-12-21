import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { ThemeProvider } from "./context/ThemeContext";
import { ToastProvider } from "./context/ToastContext";
import { AppLayout } from "./components/layout/AppLayout";
import { DashboardPage } from "./pages/DashboardPage";
import { ProductsPage } from "./pages/ProductsPage";
import { ProductDetailPage } from "./pages/ProductDetailPage";
import { ReviewsPage } from "./pages/ReviewsPage";
import { AspectInsightsPage } from "./pages/AspectInsightsPage";
import { AdGeneratorPage } from "./pages/AdGeneratorPage";
import { ModelMetricsPage } from "./pages/ModelMetricsPage";

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<AppLayout />}>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/products" element={<ProductsPage />} />
              <Route path="/products/:productId" element={<ProductDetailPage />} />
              <Route path="/reviews" element={<ReviewsPage />} />
              <Route path="/aspects" element={<AspectInsightsPage />} />
              <Route path="/ads" element={<AdGeneratorPage />} />
              <Route path="/model" element={<ModelMetricsPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </ThemeProvider>
  );
}
