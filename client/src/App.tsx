import { Navigate, Route, Routes } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import ShopLayout from './components/ShopLayout';
import { AccountLayout, Addresses, MyOrder, MyOrders, Profile, Wishlist } from './pages/account/Account';
import { Brands, Categories, ProductForm, Products } from './pages/admin/Catalog';
import Dashboard from './pages/admin/Dashboard';
import { Locations, Movements, Stock, Transfers } from './pages/admin/Inventory';
import { AdminLayout } from './pages/admin/Layout';
import { Audit, Coupons, CustomerDetail, Customers, Reports, Reviews, Roles, SettingsPage, StaffUsers } from './pages/admin/Manage';
import { OrderDetail, OrderList } from './pages/admin/Orders';
import { PosBilling, PosSale, PosSales } from './pages/admin/Pos';
import { ForgotPassword, Login, Register, ResetPassword } from './pages/shop/Auth';
import Cart from './pages/shop/Cart';
import Checkout from './pages/shop/Checkout';
import Home from './pages/shop/Home';
import Listing from './pages/shop/Listing';
import Policy from './pages/shop/Policy';
import ProductPage from './pages/shop/ProductPage';
import Stores from './pages/shop/Stores';

export default function App() {
  return (
    <>
      <ToastContainer position="top-right" autoClose={3000} newestOnTop closeOnClick pauseOnHover theme="light" />
      <Routes>
      <Route element={<ShopLayout />}>
        <Route index element={<Home />} />
        <Route path="category/:slug" element={<Listing />} />
        <Route path="search" element={<Listing />} />
        <Route path="product/:slug" element={<ProductPage />} />
        <Route path="cart" element={<Cart />} />
        <Route path="checkout" element={<Checkout />} />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />
        <Route path="forgot-password" element={<ForgotPassword />} />
        <Route path="reset-password" element={<ResetPassword />} />
        <Route path="page/:page" element={<Policy />} />
        <Route path="stores" element={<Stores />} />
        <Route path="account" element={<AccountLayout />}>
          <Route index element={<MyOrders />} />
          <Route path="orders" element={<MyOrders />} />
          <Route path="orders/:id" element={<MyOrder />} />
          <Route path="addresses" element={<Addresses />} />
          <Route path="wishlist" element={<Wishlist />} />
          <Route path="profile" element={<Profile />} />
        </Route>
      </Route>
      <Route path="admin" element={<AdminLayout />}>
        <Route index element={<Dashboard />} />
        <Route path="reports" element={<Reports />} />
        <Route path="orders" element={<OrderList />} />
        <Route path="orders/:id" element={<OrderDetail />} />
        <Route path="shipments" element={<OrderList shipments />} />
        <Route path="customers" element={<Customers />} />
        <Route path="customers/:id" element={<CustomerDetail />} />
        <Route path="coupons" element={<Coupons />} />
        <Route path="pos" element={<PosBilling />} />
        <Route path="pos/sales" element={<PosSales />} />
        <Route path="pos/sales/:id" element={<PosSale />} />
        <Route path="products" element={<Products />} />
        <Route path="products/:id" element={<ProductForm />} />
        <Route path="categories" element={<Categories />} />
        <Route path="brands" element={<Brands />} />
        <Route path="reviews" element={<Reviews />} />
        <Route path="stock" element={<Stock />} />
        <Route path="transfers" element={<Transfers />} />
        <Route path="movements" element={<Movements />} />
        <Route path="locations" element={<Locations />} />
        <Route path="staff" element={<StaffUsers />} />
        <Route path="roles" element={<Roles />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="audit" element={<Audit />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </>
  );
}
