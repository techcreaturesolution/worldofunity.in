import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import ErrorBoundary from './components/ErrorBoundary';
import ShopLayout from './components/ShopLayout';
import { Loading } from './components/ui';
import Home from './pages/shop/Home';

const Listing = lazy(() => import('./pages/shop/Listing'));
const ProductPage = lazy(() => import('./pages/shop/ProductPage'));
const Cart = lazy(() => import('./pages/shop/Cart'));
const Checkout = lazy(() => import('./pages/shop/Checkout'));
const Policy = lazy(() => import('./pages/shop/Policy'));
const About = lazy(() => import('./pages/shop/About'));
const Stores = lazy(() => import('./pages/shop/Stores'));

const Login = lazy(() => import('./pages/shop/Auth').then((m) => ({ default: m.Login })));
const Register = lazy(() => import('./pages/shop/Auth').then((m) => ({ default: m.Register })));
const ForgotPassword = lazy(() => import('./pages/shop/Auth').then((m) => ({ default: m.ForgotPassword })));
const ResetPassword = lazy(() => import('./pages/shop/Auth').then((m) => ({ default: m.ResetPassword })));

const AccountLayout = lazy(() => import('./pages/account/Account').then((m) => ({ default: m.AccountLayout })));
const MyOrders = lazy(() => import('./pages/account/Account').then((m) => ({ default: m.MyOrders })));
const MyOrder = lazy(() => import('./pages/account/Account').then((m) => ({ default: m.MyOrder })));
const MyReturns = lazy(() => import('./pages/account/Account').then((m) => ({ default: m.MyReturns })));
const MyReturnDetail = lazy(() => import('./pages/account/Account').then((m) => ({ default: m.MyReturnDetail })));
const Addresses = lazy(() => import('./pages/account/Account').then((m) => ({ default: m.Addresses })));
const Wishlist = lazy(() => import('./pages/account/Account').then((m) => ({ default: m.Wishlist })));
const Profile = lazy(() => import('./pages/account/Account').then((m) => ({ default: m.Profile })));

const AdminLayout = lazy(() => import('./pages/admin/Layout').then((m) => ({ default: m.AdminLayout })));
const Dashboard = lazy(() => import('./pages/admin/Dashboard'));
const Products = lazy(() => import('./pages/admin/Catalog').then((m) => ({ default: m.Products })));
const ProductForm = lazy(() => import('./pages/admin/Catalog').then((m) => ({ default: m.ProductForm })));
const Categories = lazy(() => import('./pages/admin/Catalog').then((m) => ({ default: m.Categories })));
const Brands = lazy(() => import('./pages/admin/Catalog').then((m) => ({ default: m.Brands })));
const Locations = lazy(() => import('./pages/admin/Inventory').then((m) => ({ default: m.Locations })));
const Movements = lazy(() => import('./pages/admin/Inventory').then((m) => ({ default: m.Movements })));
const Stock = lazy(() => import('./pages/admin/Inventory').then((m) => ({ default: m.Stock })));
const Transfers = lazy(() => import('./pages/admin/Inventory').then((m) => ({ default: m.Transfers })));
const OrderDetail = lazy(() => import('./pages/admin/Orders').then((m) => ({ default: m.OrderDetail })));
const OrderList = lazy(() => import('./pages/admin/Orders').then((m) => ({ default: m.OrderList })));
const ReturnDetail = lazy(() => import('./pages/admin/Returns').then((m) => ({ default: m.ReturnDetail })));
const ReturnList = lazy(() => import('./pages/admin/Returns').then((m) => ({ default: m.ReturnList })));
const PosBilling = lazy(() => import('./pages/admin/Pos').then((m) => ({ default: m.PosBilling })));
const PosSale = lazy(() => import('./pages/admin/Pos').then((m) => ({ default: m.PosSale })));
const PosSales = lazy(() => import('./pages/admin/Pos').then((m) => ({ default: m.PosSales })));
const Audit = lazy(() => import('./pages/admin/Manage').then((m) => ({ default: m.Audit })));
const Coupons = lazy(() => import('./pages/admin/Manage').then((m) => ({ default: m.Coupons })));
const CustomerDetail = lazy(() => import('./pages/admin/Manage').then((m) => ({ default: m.CustomerDetail })));
const Customers = lazy(() => import('./pages/admin/Manage').then((m) => ({ default: m.Customers })));
const Reports = lazy(() => import('./pages/admin/Manage').then((m) => ({ default: m.Reports })));
const Reviews = lazy(() => import('./pages/admin/Manage').then((m) => ({ default: m.Reviews })));
const Roles = lazy(() => import('./pages/admin/Manage').then((m) => ({ default: m.Roles })));
const SettingsPage = lazy(() => import('./pages/admin/Manage').then((m) => ({ default: m.SettingsPage })));
const StaffUsers = lazy(() => import('./pages/admin/Manage').then((m) => ({ default: m.StaffUsers })));

export default function App() {
  return (
    <ErrorBoundary>
      <Suspense fallback={<Loading />}>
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
        <Route path="page/about" element={<About />} />
        <Route path="about" element={<About />} />
        <Route path="page/:page" element={<Policy />} />
        <Route path="stores" element={<Stores />} />
        <Route path="account" element={<AccountLayout />}>
          <Route index element={<MyOrders />} />
          <Route path="orders" element={<MyOrders />} />
          <Route path="orders/:id" element={<MyOrder />} />
          <Route path="returns" element={<MyReturns />} />
          <Route path="returns/:id" element={<MyReturnDetail />} />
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
        <Route path="returns" element={<ReturnList />} />
        <Route path="returns/:id" element={<ReturnDetail />} />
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
      </Suspense>
    </ErrorBoundary>
  );
}
