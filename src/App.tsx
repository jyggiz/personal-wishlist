import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { BottomNav } from './components/BottomNav';
import { LoginPage } from './pages/LoginPage';
import { MyWishlistPage } from './pages/MyWishlistPage';
import { PartnerWishlistPage } from './pages/PartnerWishlistPage';
import { AddEditItemPage } from './pages/AddEditItemPage';
import { ItemDetailPage } from './pages/ItemDetailPage';
import { ProfilePage } from './pages/ProfilePage';

function AppLayout() {
  return (
    <div className="app-shell">
      <main className="app-main">
        <Outlet />
      </main>
      <BottomNav />
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route element={<ProtectedRoute />}>
              <Route element={<AppLayout />}>
                <Route path="/" element={<MyWishlistPage />} />
                <Route path="/partner" element={<PartnerWishlistPage />} />
                <Route path="/add" element={<AddEditItemPage />} />
                <Route path="/item/:id" element={<ItemDetailPage />} />
                <Route path="/item/:id/edit" element={<AddEditItemPage />} />
                <Route path="/profile" element={<ProfilePage />} />
              </Route>
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
