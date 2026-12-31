"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { adminDashboardCache, clearAdminDashboardCache, setAdminDashboardCache } from "@/lib/admin-dashboard-cache";
import { downloadInvoicePdf } from "@/lib/invoice-download";
import { AdminProxySettings, SupplierImport, SupplierOrderActions, SupplierPlanBrowser, SupplierVariantEditor, emptySupplierVariant, useSupplierLocations } from "./admin-supplier";
import { AdminWalletCredit } from "./admin-wallet-credit";
import { AdminUserProfile } from "./admin-user-profile";
import { AdminDevMode } from "./admin-dev-mode";
import { AdminCoupons } from "./admin-coupons";
import { AdminActivity } from "./admin-activity";
import { AdminBlogs } from "./admin-blogs";
import { AdminSeo } from "./admin-seo";
import { AdminAccess } from "./admin-access";
import { TwoFactorStep } from "@/components/ui/two-factor";
import { AdminLinks } from "./admin-links";
import { KpiCards, OrderStatusDonut, RevenueArea, TopProducts } from "./admin-overview-charts";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { NotificationBell } from "@/components/layout/notification-bell";
import { authClient } from "@/lib/auth-client";
import "@/styles/admin-panel.css";
import { Icon } from "@/components/ui/icons";
import { AdminTopups, PAYMENT_METHOD_LABEL } from "./admin-topups";
import { OrderFilterBar, buildRevenueChart, defaultOrderFilter, filterOrders, isFilterActive, summarizeOrders, variantOptions } from "./admin-order-filter";
import { useErrorToast } from "@/lib/toast";
import { Pagination, paginate } from "./admin-pagination";
import BrandLogo from "@/components/ui/brand-logo";

const CHANNEL_LABEL = { bkash: "bKash", nagad: "Nagad", rocket: "Rocket", upay: "Upay" };
const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
// Each tab and the admin permission it needs (backend/lib/admin-permissions.js).
const tabs = [["Overview", "overview"], ["Proxy settings", "orders"], ["Products", "products"], ["Orders", "orders"], ["Users", "users"], ["Activity", "activity"], ["Coupons", "coupons"], ["Reviews", "reviews"], ["Product history", "product_history"], ["Blogs", "blogs"], ["SEO", "seo"], ["Admins", "admins"]];
const TAB_ICON = { Overview: "dashboard", "Proxy settings": "server", Products: "package", Orders: "cart", Users: "user", Activity: "layers", Coupons: "discount", Reviews: "star", "Product history": "grid", Blogs: "blog", SEO: "search", Admins: "shield" };
// Shown under the page title for each section.
const TAB_INTRO = { Overview: "Manage your catalog, inventory, orders and more.", "Proxy settings": "Proxy logins and protocols for delivered orders.", Products: "Add products, variants and inventory codes.", Orders: "Confirm, decline, hold and download invoices.", Users: "Customers, purchases, wallet credit and bans.", Activity: "What customers and admins did, and when.", Coupons: "Discount codes and where they apply.", Reviews: "Reply to or remove product comments.", "Product history": "Every product change, with the admin and time.", Blogs: "Write and publish blog posts.", SEO: "Titles, meta descriptions, keywords, slugs, schema and page text.", Admins: "Who can open the admin panel, and which sections." };
const productCategories = ["Discount Proxy Panel", "Monthly ISP Proxy", "Dedicated Servers", "Private Proxy", "Residential Static Proxy", "VPS"];
const parseCodes = (text) => String(text || "").split(/\r?\n/).map((code) => code.trim()).filter(Boolean);
const emptyVariant = { name: "", capacity: "", unit: "GB", price: "", priceUsd: "", priceBdt: "", codesText: "" };
const emptyProduct = { name: "", codeNumber: "", description: "", imageUrl: "", category: "Discount Proxy Panel", brand: "", price: "", priceUsd: "", priceBdt: "", currency: "USD", discountPercent: "0", rating: "0", reviewCount: "0", showInPopular: true, popularOrder: "0", active: true, quantity: "10", inventoryCodes: "", variants: [], source: "manual", supplierCategory: "" };

export function AdminDashboard() {
  const [tab, setTab] = useState("Overview");
  // Phones and tablets: the sidebar slides in over the page.
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [data, setData] = useState({ stats: null, chart: [], recentOrders: [] });
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [users, setUsers] = useState([]);
  const creditRef = useRef(null);
  const [admins, setAdmins] = useState([]);
  const [access, setAccess] = useState(null);
  const can = useCallback((key) => Boolean(access?.permissions?.includes(key)), [access]);
  const visibleTabs = useMemo(() => tabs.filter(([, key]) => can(key)).map(([label]) => label), [can]);
  const [productActivity, setProductActivity] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [product, setProduct] = useState(emptyProduct);
  const [editingId, setEditingId] = useState("");
  const [codes, setCodes] = useState("");
  const [stockQuantity, setStockQuantity] = useState("0");
  const [stockVariantId, setStockVariantId] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  useErrorToast(error && error.includes("Admin access is not configured") ? `${error} Add this account email to ADMIN_EMAILS in the backend environment, then restart the API.` : error);
  const [loading, setLoading] = useState(true);
  const [orderFilter, setOrderFilter] = useState(defaultOrderFilter);
  const [chartCurrency, setChartCurrency] = useState("USD");
  const [locationOptions, rememberLocations] = useSupplierLocations();
  const [imageUploading, setImageUploading] = useState(false);
  const [imageError, setImageError] = useState("");
  const [cropImage, setCropImage] = useState(null);
  const [cropZoom, setCropZoom] = useState(1);
  // Customer whose activity log opens when "Activity" is clicked in the Users tab.
  const [activityUser, setActivityUser] = useState(null);
  const [profileUserId, setProfileUserId] = useState("");
  const [userPage, setUserPage] = useState(1);
  const usersShown = paginate(users, userPage, USERS_PER_PAGE);
  const closeProfile = useCallback(() => setProfileUserId(""), []);
  // Keeps the image covering the 320px crop square when it is bigger, or inside it when zoomed out smaller.
  const clampCrop = (offset, image, zoom) => {
    const axis = (value, size) => size >= 320 ? Math.min(0, Math.max(320 - size, value)) : Math.max(0, Math.min(320 - size, value));
    const scale = image.baseScale * zoom;
    return { x: axis(offset.x, image.width * scale), y: axis(offset.y, image.height * scale) };
  };
  const [cropOffset, setCropOffset] = useState({ x: 0, y: 0 });
  const cropDrag = useRef(null);
  const cropStage = useRef(null);
  useErrorToast(imageError);
  const isApiProduct = product.source === "myproxyapi";
  const filteredOrders = useMemo(() => filterOrders(orders, orderFilter), [orders, orderFilter]);
  const heldOrders = useMemo(() => orders.filter((order) => order.status === "pending" && order.onHold), [orders]);
  const orderSummary = useMemo(() => summarizeOrders(filteredOrders), [filteredOrders]);
  const revenueChart = useMemo(() => buildRevenueChart(filteredOrders, orderFilter, chartCurrency, data.stats?.bdtPerUsd || 0), [filteredOrders, orderFilter, chartCurrency, data.stats?.bdtPerUsd]);
  const filterVariants = useMemo(() => variantOptions(orders, products), [orders, products]);
  const filterActive = isFilterActive(orderFilter);
  const filterBar = <OrderFilterBar filter={orderFilter} onChange={setOrderFilter} variants={filterVariants} total={orders.length} shown={filteredOrders.length} />;

  // True until a Google Authenticator code was entered in this browser (it lasts 12 hours).
  const [needsCode, setNeedsCode] = useState(false);
  const api = useCallback(async (path, options = {}) => {
    const response = await fetch(`${apiUrl}/api${path}`, { ...options, credentials: "include", headers: { ...(options.body ? { "Content-Type": "application/json" } : {}), ...options.headers } });
    const result = await response.json();
    if (!response.ok) {
      if (result.twoFactor) { clearAdminDashboardCache(); setNeedsCode(true); }
      throw new Error(result.error || "Request failed.");
    }
    return result;
  }, []);

  // Uploads the chosen file to Cloudinary through the API; the returned URL is saved with the product.
  async function uploadImage(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setImageError("");
    if (!["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"].includes(file.type)) return setImageError("Choose a JPG, PNG, WebP, GIF or AVIF image.");
    if (file.size > 5 * 1024 * 1024) return setImageError("The image must be 5 MB or smaller.");
    const src = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      const scale = Math.max(320 / image.naturalWidth, 320 / image.naturalHeight);
      // Starts zoomed to fit, so the whole image shows; zooming in crops, zooming out adds white space around it.
      const fitZoom = Math.min(320 / image.naturalWidth, 320 / image.naturalHeight) / scale;
      setCropImage({ file, image, src, width: image.naturalWidth, height: image.naturalHeight, baseScale: scale });
      setCropZoom(fitZoom);
      setCropOffset({ x: (320 - image.naturalWidth * scale * fitZoom) / 2, y: (320 - image.naturalHeight * scale * fitZoom) / 2 });
    };
    image.onerror = () => { URL.revokeObjectURL(src); setImageError("This image could not be opened."); };
    image.src = src;
  }

  function moveCrop(event) {
    if (!cropDrag.current || !cropStage.current) return;
    const rect = cropStage.current.getBoundingClientRect();
    const dx = (event.clientX - cropDrag.current.x) * (320 / rect.width);
    const dy = (event.clientY - cropDrag.current.y) * (320 / rect.height);
    setCropOffset(clampCrop({ x: cropDrag.current.ox + dx, y: cropDrag.current.oy + dy }, cropImage, cropZoom));
  }

  async function confirmCrop() {
    if (!cropImage) return;
    setImageUploading(true);
    setImageError("");
    try {
      const scale = cropImage.baseScale * cropZoom;
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 800;
      const context = canvas.getContext("2d");
      // White behind the image, for the space shown when it is zoomed out smaller than the square.
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, 800, 800);
      const ratio = 800 / 320;
      context.drawImage(cropImage.image, cropOffset.x * ratio, cropOffset.y * ratio, cropImage.width * scale * ratio, cropImage.height * scale * ratio);
      const blob = await new Promise((resolve, reject) => canvas.toBlob((result) => result ? resolve(result) : reject(new Error("Could not crop this image.")), "image/jpeg", 0.9));
      const result = await api("/admin/uploads/product-image", { method: "POST", body: blob, headers: { "Content-Type": "image/jpeg" } });
      setProduct((current) => ({ ...current, imageUrl: result.url }));
      URL.revokeObjectURL(cropImage.src);
      setCropImage(null);
    } catch (uploadError) { setImageError(uploadError.message); }
    finally { setImageUploading(false); }
  }

  const applySnapshot = useCallback((snapshot) => {
    setAccess(snapshot.access || null);
    setData(snapshot.data || { stats: null, chart: [], recentOrders: [] }); setProducts(snapshot.products || []); setOrders(snapshot.orders || []); setUsers(snapshot.users || []); setAdmins(snapshot.admins || []); setProductActivity(snapshot.productActivity || []); setReviews(snapshot.reviews || []);
    const allowed = tabs.filter(([, key]) => snapshot.access?.permissions?.includes(key)).map(([label]) => label);
    setTab((current) => allowed.includes(current) ? current : allowed[0] || "Overview");
  }, []);

  // Loads only the sections this admin is allowed to see.
  const refresh = useCallback(async (force = false) => {
    if (!force && adminDashboardCache) { applySnapshot(adminDashboardCache); setLoading(false); return; }
    setLoading(true); setError("");
    try {
      const accessData = await api("/admin/access");
      if (!accessData.twoFactor?.verified) { setNeedsCode(true); return; }
      const allowed = new Set(accessData.permissions || []);
      const when = (keys, path, pick) => keys.some((key) => allowed.has(key)) ? api(path).then(pick) : Promise.resolve(undefined);
      const [overview, productList, orderList, userList, adminList, activityList, reviewList] = await Promise.all([
        when(["overview"], "/admin/overview", (result) => result),
        when(["products", "coupons", "overview", "orders"], "/admin/products", (result) => result.products),
        when(["orders", "overview"], "/admin/orders", (result) => result.orders),
        when(["users"], "/admin/users", (result) => result.users),
        when(["admins"], "/admin/admins", (result) => result.admins),
        when(["product_history"], "/admin/product-activity", (result) => result.activity),
        when(["reviews"], "/admin/reviews", (result) => result.reviews),
      ]);
      const snapshot = { access: accessData, data: overview || { stats: null, chart: [], recentOrders: [] }, products: productList || [], orders: orderList || [], users: userList || [], admins: adminList || [], productActivity: activityList || [], reviews: reviewList || [] };
      setAdminDashboardCache(snapshot);
      applySnapshot(snapshot);
    } catch (requestError) { setError(requestError.message); }
    finally { setLoading(false); }
  }, [api, applySnapshot]);

  // Ban signs the user out everywhere and blocks sign-in; delete removes the account (orders are kept).
  async function banUser(user) {
    const reason = window.prompt(`Ban ${user.email}? They are signed out everywhere and cannot sign in until you unban them.\n\nReason (optional, for your records):`, "");
    if (reason === null) return;
    setError(""); setMessage("");
    try { await api(`/admin/users/${user.id}/ban`, { method: "POST", body: JSON.stringify({ reason }) }); setMessage(`${user.email} is banned.`); await refresh(true); }
    catch (requestError) { setError(requestError.message); }
  }

  async function unbanUser(user) {
    if (!window.confirm(`Unban ${user.email}? They can sign in again.`)) return;
    setError(""); setMessage("");
    try { await api(`/admin/users/${user.id}/unban`, { method: "POST" }); setMessage(`${user.email} can sign in again.`); await refresh(true); }
    catch (requestError) { setError(requestError.message); }
  }

  async function deleteUser(user) {
    if (!window.confirm(`Delete the account ${user.email}?\n\nTheir sign-in, cart and notifications are removed. Orders and wallet history are kept. This cannot be undone.`)) return;
    setError(""); setMessage("");
    try {
      try { await api(`/admin/users/${user.id}`, { method: "DELETE" }); }
      catch (requestError) {
        // A wallet with money in it needs a second confirmation.
        if (!/wallet/i.test(requestError.message) || !window.confirm(`${requestError.message}`)) throw requestError;
        await api(`/admin/users/${user.id}?confirmBalance=1`, { method: "DELETE" });
      }
      setMessage(`${user.email} was deleted.`); await refresh(true);
    } catch (requestError) { setError(requestError.message); }
  }

  async function saveReviewReply(event, review) {
    event.preventDefault(); setError(""); setMessage("");
    const reply = new FormData(event.currentTarget).get("reply");
    try { await api(`/admin/products/${review.productId}/reviews/${review.id}/reply`, { method: "PATCH", body: JSON.stringify({ reply }) }); setMessage("Admin reply saved."); await refresh(true); }
    catch (requestError) { setError(requestError.message); }
  }

  async function deleteReview(review) {
    if (!window.confirm(`Delete this comment on ${review.productName}?`)) return;
    setError(""); setMessage("");
    try { await api(`/admin/products/${review.productId}/reviews/${review.id}`, { method: "DELETE" }); setMessage("Comment deleted."); await refresh(true); }
    catch (requestError) { setError(requestError.message); }
  }

  useEffect(() => {
    const clearCache = () => { clearAdminDashboardCache(); };
    window.addEventListener("ipdokan:signout", clearCache);
    refresh();
    return () => window.removeEventListener("ipdokan:signout", clearCache);
  }, [refresh]);

  async function saveProduct(event) {
    event.preventDefault(); setError(""); setMessage("");
    try {
      const method = editingId ? "PATCH" : "POST";
      const path = editingId ? `/admin/products/${editingId}` : "/admin/products";
      if (!product.variants.length) throw new Error("Add at least one variant and set its price there.");
      if (product.source === "myproxyapi") {
        const variants = product.variants.map((variant) => ({ ...(variant.id ? { id: variant.id } : {}), name: String(variant.name || "").trim(), priceUsd: Number(variant.priceUsd), priceBdt: Number(variant.priceBdt), supplier: { planId: Number(variant.planId), period: variant.period, locations: String(variant.locations || "").trim(), protocol: variant.protocol } }));
        const lowestUsdPrice = Math.min(...variants.map((variant) => variant.priceUsd));
        const lowestBdtPrice = Math.min(...variants.map((variant) => variant.priceBdt));
        const body = { ...product, price: lowestUsdPrice, priceUsd: lowestUsdPrice, priceBdt: lowestBdtPrice, discountPercent: Number(product.discountPercent), rating: Number(product.rating), reviewCount: Number(product.reviewCount), popularOrder: Number(product.popularOrder), variants };
        delete body.inventoryCodes; delete body.quantity;
        await api(path, { method, body: JSON.stringify(body) });
        setProduct(emptyProduct); setEditingId(""); setMessage(editingId ? "API product updated." : "API product added. It is now on sale in its category."); await refresh(true);
        return;
      }
      for (let index = 0; index < product.variants.length; index += 1) {
        const variant = product.variants[index];
        const label = `Variant ${index + 1}`;
        if (!String(variant.capacity || "").trim()) throw new Error(`${label}: Capacity is required (for example, 5 or 10).`);
        const capacity = Number(variant.capacity);
        if (!Number.isFinite(capacity) || capacity <= 0) throw new Error(`${label}: Capacity must be greater than 0.`);
        if (!variant.price || !Number.isFinite(Number(variant.price)) || Number(variant.price) < 0) throw new Error(`${label}: Price is required and must be a valid number.`);
        if (variant.priceUsd === "" || !Number.isFinite(Number(variant.priceUsd)) || Number(variant.priceUsd) < 0) throw new Error(`${label}: USD price is required.`);
        if (variant.priceBdt === "" || !Number.isFinite(Number(variant.priceBdt)) || Number(variant.priceBdt) < 0) throw new Error(`${label}: BDT price is required.`);
        if (!variant.id && !parseCodes(variant.codesText).length) throw new Error(`${label}: Add at least one code (one code per line).`);
      }
      const enteredCodes = product.variants.flatMap((variant) => parseCodes(variant.codesText));
      const duplicateCode = enteredCodes.find((code, index) => enteredCodes.indexOf(code) !== index);
      if (duplicateCode) throw new Error(`The code "${duplicateCode}" is entered more than once. Each code must be unique.`);
      const variants = product.variants.map((variant) => {
        const name = variant.capacity ? `${String(variant.capacity).trim()} ${variant.unit || "GB"}` : String(variant.name || "").trim();
        const codes = parseCodes(variant.codesText);
        if (variant.id) return { id: variant.id, name, price: Number(variant.price), priceUsd: Number(variant.priceUsd), priceBdt: Number(variant.priceBdt), newCodes: codes };
        return { name, price: Number(variant.price), priceUsd: Number(variant.priceUsd), priceBdt: Number(variant.priceBdt), codes };
      });
      const lowestUsdPrice = Math.min(...variants.map((variant) => variant.priceUsd));
      const lowestBdtPrice = Math.min(...variants.map((variant) => variant.priceBdt));
      const body = { ...product, price: lowestUsdPrice, priceUsd: lowestUsdPrice, priceBdt: lowestBdtPrice, discountPercent: Number(product.discountPercent), rating: Number(product.rating), reviewCount: Number(product.reviewCount), popularOrder: Number(product.popularOrder), variants };
      if (!editingId) { body.quantity = 0; body.codes = []; }
      delete body.inventoryCodes;
      await api(path, { method, body: JSON.stringify(body) });
      setProduct(emptyProduct); setEditingId(""); setMessage(editingId ? "Product updated." : "Product added."); await refresh(true);
    } catch (requestError) { setError(requestError.message); }
  }

  async function saveStock(event) {
    event.preventDefault(); setError(""); setMessage("");
    try {
      const result = await api(`/admin/products/${editingId}/stock`, { method: "PATCH", body: JSON.stringify({ quantity: Number(stockQuantity), codes: codes.split(/\r?\n/), variantId: stockVariantId || undefined }) });
      setCodes(""); setMessage(`Stock quantity updated: ${result.stockAvailable} available.`); await refresh(true);
    } catch (requestError) { setError(requestError.message); }
  }

  async function markPaid(order) {
    setError(""); setMessage("");
    try {
      const result = await api(`/admin/orders/${order._id}/confirm-payment`, { method: "POST" });
      setMessage(order.source === "myproxyapi"
        ? (result.order?.status === "paid" ? `Payment confirmed for ${order.productName}; the proxies were ordered from MyProxyApi.` : `Payment confirmed, but ordering from MyProxyApi failed: ${result.order?.supplierError || "see the order"}.`)
        : `Payment confirmed for ${order.productName}; ${order.quantity || 1} code(s) were delivered.`);
      await refresh(true);
    }
    catch (requestError) { setError(requestError.message); }
  }

  // Permanent: removes the order and its amount from income (e.g. demo or test orders).
  async function deleteOrder(order) {
    const label = `#${String(order._id).slice(-7)} — ${order.productName}, ${order.currency} ${Number(order.amount).toFixed(2)}, ${order.userEmail || order.userName || "customer"}`;
    const effect = order.status === "paid" ? `\n\nThis paid order's amount will be removed from income. Delivered codes stay sold and no money is refunded.` : order.status === "pending" ? "\n\nIts reserved stock goes back to the product." : "";
    if (!window.confirm(`Delete order ${label} permanently?${effect}\n\nThis cannot be undone.`)) return;
    setError(""); setMessage("");
    try {
      await api(`/admin/orders/${order._id}`, { method: "DELETE" });
      setMessage(`Order #${String(order._id).slice(-7)} deleted.${order.status === "paid" ? ` ${order.currency} ${Number(order.amount).toFixed(2)} removed from income.` : ""}`);
      await refresh(true);
    } catch (requestError) { setError(requestError.message); }
  }

  // Decline: the order is cancelled, its reserved stock goes back and the customer is told.
  async function cancelOrder(order) {
    const reason = window.prompt(`Decline order #${String(order._id).slice(-7)} (${order.productName}) and put its stock back?\n\nReason shown to the customer (optional):`, order.onHold ? "Payment could not be verified" : "");
    if (reason === null) return;
    setError(""); setMessage("");
    try { await api(`/admin/orders/${order._id}/cancel`, { method: "POST", body: JSON.stringify({ reason }) }); setMessage("Order declined and its reserved stock restored."); await refresh(true); }
    catch (requestError) { setError(requestError.message); }
  }

  // Hold: keeps an unpaid order (and its stock) from expiring until an admin confirms or declines it.
  async function holdOrder(order) {
    setError(""); setMessage("");
    try {
      if (order.onHold) {
        if (!window.confirm("Release the hold? The order then expires like any unpaid order unless it is confirmed.")) return;
        await api(`/admin/orders/${order._id}/hold`, { method: "POST", body: JSON.stringify({ release: true }) });
        setMessage("Hold released.");
      } else {
        const reason = window.prompt(`Put order #${String(order._id).slice(-7)} on hold? Its stock stays reserved until you confirm or decline it.\n\nReason (for admins):`, "Checking payment");
        if (reason === null) return;
        await api(`/admin/orders/${order._id}/hold`, { method: "POST", body: JSON.stringify({ reason }) });
        setMessage("Order put on hold.");
      }
      await refresh(true);
    } catch (requestError) { setError(requestError.message); }
  }

  async function deleteProduct(productToDelete) {
    if (!window.confirm(`Delete "${productToDelete.name}" permanently?`)) return;
    setError(""); setMessage("");
    try {
      await api(`/admin/products/${productToDelete.id}`, { method: "DELETE" });
      if (editingId === productToDelete.id) { setEditingId(""); setProduct(emptyProduct); }
      setMessage("Product deleted.");
      await refresh(true);
    } catch (requestError) { setError(requestError.message); }
  }

  function edit(productToEdit) {
    setEditingId(productToEdit._id); setProduct({ name: productToEdit.name, codeNumber: productToEdit.codeNumber, description: productToEdit.description || "", imageUrl: productToEdit.imageUrl || "", category: productToEdit.category || "Other", brand: productToEdit.brand || "", price: String(productToEdit.price), priceUsd: String(productToEdit.priceUsd ?? productToEdit.price ?? ""), priceBdt: String(productToEdit.priceBdt ?? ""), currency: productToEdit.currency || "USD", discountPercent: String(productToEdit.discountPercent || 0), rating: String(productToEdit.rating || 0), reviewCount: String(productToEdit.reviewCount || 0), showInPopular: Boolean(productToEdit.showInPopular), popularOrder: String(productToEdit.popularOrder || 0), active: productToEdit.active, quantity: String(productToEdit.stockAvailable), inventoryCodes: "", source: productToEdit.source || "manual", supplierCategory: productToEdit.supplierCategory || "", variants: (productToEdit.variants || []).map((variant) => {
      if (productToEdit.source === "myproxyapi") return { id: variant._id, name: variant.name, priceUsd: String(variant.priceUsd ?? variant.price ?? ""), priceBdt: String(variant.priceBdt ?? ""), planId: String(variant.supplier?.planId ?? ""), period: variant.supplier?.period || "1", locations: variant.supplier?.locations || "", protocol: variant.supplier?.protocol || "http", costUsd: variant.supplier?.costUsd ?? null, planName: variant.supplier?.planName || "" };
      const match = String(variant.name || "").trim().match(/^(\d+(?:\.\d+)?)\s*(MB|GB|IP)$/i);
      return { id: variant._id, name: variant.name, capacity: match?.[1] || "", unit: match?.[2]?.toUpperCase() || "GB", price: String(variant.price), priceUsd: String(variant.priceUsd ?? variant.price ?? ""), priceBdt: String(variant.priceBdt ?? ""), codesText: "", legacyStock: variant.stockQuantity !== null && variant.stockQuantity !== undefined, available: variant.stockQuantity ?? variant.codes.filter((code) => code.status === "available").length };
    }) }); setCodes(""); setStockVariantId(productToEdit.variants?.[0]?._id || ""); setStockQuantity(String(productToEdit.variants?.[0]?.stockQuantity ?? productToEdit.variants?.[0]?.codes?.filter((code) => code.status === "available").length ?? productToEdit.stockAvailable));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openTab(item) {
    setTab(item);
    setSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function signOut() {
    try {
      const result = await authClient.signOut();
      if (result?.error) throw new Error(result.error.message || "Could not sign out.");
      clearAdminDashboardCache();
      window.dispatchEvent(new Event("ipdokan:signout"));
      window.location.assign("/");
    } catch (signOutError) { setError(signOutError.message || "Could not sign out."); }
  }

  // Tables never scroll sideways. A table that does not fit its card with every cell on one line is
  // shown as cards instead (class is-stacked), each cell labelled with its column heading (data-label).
  // The orders table wraps inside fixed columns, so it only stacks when its card is narrower than 820px.
  const mainRef = useRef(null);
  useEffect(() => {
    const root = mainRef.current;
    if (!root) return undefined;
    let frame = 0;
    const layout = () => {
      frame = 0;
      root.querySelectorAll("table.admin-table").forEach((table) => {
        const heads = [...table.querySelectorAll("thead th")].map((th) => th.textContent.trim());
        table.querySelectorAll("tbody tr").forEach((row) => [...row.children].forEach((cell, index) => { if (!cell.dataset.label && heads[index]) cell.dataset.label = heads[index]; }));
        const room = table.parentElement.clientWidth;
        let fits;
        if (table.classList.contains("admin-order-table")) fits = room >= 820;
        else {
          table.classList.remove("is-stacked");
          table.classList.add("is-measuring");
          fits = table.scrollWidth <= room + 1;
          table.classList.remove("is-measuring");
        }
        table.classList.toggle("is-stacked", !fits);
      });
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(layout); };
    layout();
    const mutations = new MutationObserver(schedule);
    mutations.observe(root, { childList: true, subtree: true });
    const resize = new ResizeObserver(schedule);
    resize.observe(root);
    return () => { cancelAnimationFrame(frame); mutations.disconnect(); resize.disconnect(); };
  }, []);

  const role = access ? (access.owner ? "Owner · full access" : `Admin · ${access.permissions?.length || 0} section${access.permissions?.length === 1 ? "" : "s"}`) : "";
  const initial = access?.email?.charAt(0).toUpperCase() || "A";

  return <main className={`admin-page admin-app${sidebarOpen ? " is-menu-open" : ""}`}>
    <aside className="ap-sidebar" id="admin-sidebar" aria-label="Admin navigation">
      <Link className="ap-brand" href="/" title="Back to the site"><BrandLogo /><small>Control room</small></Link>
      <nav className="ap-nav" aria-label="Admin sections">
        {visibleTabs.map((item) => <button key={item} type="button" className={tab === item ? "is-active" : ""} aria-current={tab === item ? "page" : undefined} onClick={() => openTab(item)}><Icon name={TAB_ICON[item]} /><span>{item}</span></button>)}
      </nav>
      {can("orders") && <div className="ap-promo">
        <span className="ap-promo-icon" aria-hidden="true"><Icon name="dashboard" /></span>
        <strong>Grow your business</strong>
        <p>{heldOrders.length ? `${heldOrders.length} order${heldOrders.length === 1 ? "" : "s"} waiting for review.` : "Track, manage and follow every order."}</p>
        <button type="button" onClick={() => openTab("Orders")}>{heldOrders.length ? "Review orders" : "View orders"} <span aria-hidden="true">→</span></button>
      </div>}
      <div className={`ap-account${accountOpen ? " is-open" : ""}`}>
        {accountOpen && <div className="ap-account-menu" role="menu">
          <Link role="menuitem" href="/">View site</Link>
          <Link role="menuitem" href="/profile">My profile</Link>
        </div>}
        <button type="button" className="ap-account-button" aria-expanded={accountOpen} onClick={() => setAccountOpen((open) => !open)}>
          <span className="ap-avatar" aria-hidden="true">{initial}</span>
          <span className="ap-account-text"><b title={access?.email}>{access?.email || "Admin"}</b><small>{access?.owner ? "Owner" : "Admin"}</small></span>
          <span className="ap-chevron" aria-hidden="true">⌄</span>
        </button>
      </div>
    </aside>
    <button type="button" className="ap-backdrop" aria-label="Close menu" tabIndex={-1} onClick={() => setSidebarOpen(false)} />

    <div className="ap-main" ref={mainRef}>
      <header className="ap-topbar">
        <button type="button" className="ap-menu-button" aria-label="Open admin menu" aria-controls="admin-sidebar" aria-expanded={sidebarOpen} onClick={() => setSidebarOpen(true)}><span /><span /><span /></button>
        <div className="ap-title">
          <span className="ap-kicker">{tab === "Overview" ? <>Welcome back <span aria-hidden="true">👋</span></> : "Admin panel"}</span>
          <h1>{tab === "Overview" ? "Admin panel" : tab}</h1>
          <p>{TAB_INTRO[tab]}</p>
        </div>
        <div className="ap-top-actions">
          {access?.email && <span className="ap-me" title={access.email}><span className="ap-avatar" aria-hidden="true">{initial}</span><span className="ap-me-text"><b>{access.email}</b><small>{role}</small></span></span>}
          <NotificationBell signedIn />
          <ThemeToggle />
          <button type="button" className="ap-icon-button" onClick={() => refresh(true)} disabled={loading} aria-label="Refresh data" title="Refresh data"><span className={`admin-refresh-icon${loading ? " is-spinning" : ""}`} aria-hidden="true">↻</span></button>
          <button type="button" className="ap-signout" onClick={signOut} title="Sign out"><Icon name="logout" /><span>Sign out</span></button>
        </div>
      </header>
      {message && <p className="admin-notice" role="status">{message}</p>}
      {needsCode ? <div className="tfa-gate"><TwoFactorStep purpose="admin" onDone={() => { setNeedsCode(false); setError(""); refresh(true); }} /></div> : loading ? <p className="admin-loading">Loading admin data…</p> : error && !access ? <p className="admin-loading">Sign in with an authorized admin account to continue.</p> : <>
        {access && !visibleTabs.length && <p className="admin-loading">Your admin account has no sections yet. Ask the owner to give you access.</p>}
        {tab === "Overview" && can("overview") && data.stats && <>
          {can("orders") && heldOrders.length > 0 && <button type="button" className="admin-held-banner" onClick={() => openTab("Orders")}><strong>{heldOrders.length} order{heldOrders.length === 1 ? "" : "s"} on hold</strong><span>Payment needs review: confirm or decline in Orders →</span></button>}
          <details className="ap-filter-panel" open={filterActive || undefined}><summary><Icon name="grid" /><span>Filter by product, variant or date</span>{filterActive && <b>On</b>}<i aria-hidden="true">⌄</i></summary>{filterBar}</details>
          <KpiCards orders={filteredOrders} summary={orderSummary} bdtPerUsd={data.stats?.bdtPerUsd || 0} />
          <div className="ap-overview-grid">
            <section className="admin-card ap-card ap-revenue-card">
              <div className="ap-card-heading">
                <span className="ap-card-icon" aria-hidden="true"><Icon name="dashboard" /></span>
                <div><h2>Revenue overview</h2><p>Paid orders {revenueChart.daily ? "per day" : "per month"}{filterActive ? " for the current filter" : ""}</p></div>
                <div className="ap-segmented" role="group" aria-label="Chart currency">{[["USD", "USD"], ["BDT", "BDT"], ["ALL", "All (USD)"]].map(([currency, label]) => <button key={currency} type="button" className={chartCurrency === currency ? "is-active" : ""} aria-pressed={chartCurrency === currency} onClick={() => setChartCurrency(currency)}>{label}</button>)}</div>
              </div>
              <RevenueArea data={revenueChart.data} daily={revenueChart.daily} currency={chartCurrency} />
            </section>
            <div className="ap-overview-side">
              <section className="admin-card ap-card"><div className="ap-card-heading"><span className="ap-card-icon is-teal" aria-hidden="true"><Icon name="layers" /></span><div><h2>Order status</h2><p>All orders in this view</p></div></div><OrderStatusDonut orders={filteredOrders} /></section>
              <section className="admin-card ap-card"><div className="ap-card-heading"><span className="ap-card-icon is-indigo" aria-hidden="true"><Icon name="discount" /></span><div><h2>Top products</h2><p>By paid revenue, in USD</p></div></div><TopProducts orders={filteredOrders} bdtPerUsd={data.stats?.bdtPerUsd || 0} /></section>
            </div>
          </div>
          <section className="admin-card ap-card ap-orders-card">
            <div className="ap-card-heading">
              <span className="ap-card-icon" aria-hidden="true"><Icon name="cart" /></span>
              <div><h2>{filterActive ? "Matching orders" : "Recent orders"}</h2><p>{data.stats.products ?? 0} products · {data.stats.users ?? 0} users · {orderSummary.pending} pending in this view</p></div>
              {can("orders") && <button type="button" className="ap-link-button" onClick={() => openTab("Orders")}>View all orders <span aria-hidden="true">→</span></button>}
            </div>
            <OrderTable key={JSON.stringify(orderFilter)} orders={filteredOrders} perPage={8} emptyText={filterActive ? "No orders match these filters." : undefined} />
          </section>
          <AdminDevMode api={api} />
          <AdminTopups api={api} refreshKey={data} />
        </>}
        {tab === "Products" && can("products") && <><SupplierImport api={api} onDone={() => refresh(true)} /><div className="admin-products-layout">
          <section className="admin-card"><h2>{editingId ? "Edit product" : "Add product"}</h2><form className="admin-form" onSubmit={saveProduct}>
            {editingId ? <p className="admin-help-text">Source: <b>{isApiProduct ? "MyProxyApi (automatic delivery)" : "Manual codes"}</b></p> : <label>Source <span className="admin-help-text">Manual: you add the codes. MyProxyApi: proxies are ordered and delivered automatically after payment.</span><select value={product.source} onChange={(event) => setProduct({ ...product, source: event.target.value, variants: [] })}><option value="manual">Manual codes</option><option value="myproxyapi">MyProxyApi (automatic)</option></select></label>}
            {isApiProduct && <SupplierPlanBrowser api={api} onUsePlan={(plan, storeCategory, supplierCategory) => { rememberLocations(plan); setProduct((current) => ({ ...current, category: current.variants.length ? current.category : storeCategory, supplierCategory: current.supplierCategory || supplierCategory, variants: [...current.variants, { ...emptySupplierVariant, planId: String(plan.id), name: plan.name.slice(0, 80) }] })); }} />}
            <label>Product name<input required maxLength={120} value={product.name} onChange={(event) => setProduct({ ...product, name: event.target.value })} /></label>
            <label>Code number / SKU<input required maxLength={80} value={product.codeNumber} onChange={(event) => setProduct({ ...product, codeNumber: event.target.value })} /></label>
            <label>Description<textarea maxLength={2000} value={product.description} onChange={(event) => setProduct({ ...product, description: event.target.value })} /></label>
            <div className="admin-image-field"><span>Product image <span className="admin-help-text">Uploaded to Cloudinary. Click Save to keep it on the product.</span></span>
              <div className="admin-image-row">
                <div className="admin-image-preview">{product.imageUrl ? <img src={product.imageUrl} alt="Product preview" /> : <span>No image</span>}</div>
                <div className="admin-image-actions">
                  <label className={`admin-secondary admin-image-upload${imageUploading ? " is-busy" : ""}`}>{imageUploading ? "Uploading…" : product.imageUrl ? "Change image" : "Upload image"}<input type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" disabled={imageUploading} onChange={uploadImage} /></label>
                  {product.imageUrl && <button type="button" className="admin-secondary" disabled={imageUploading} onClick={() => setProduct({ ...product, imageUrl: "" })}>Remove</button>}
                  <small className="admin-help-text">JPG, PNG, WebP, GIF or AVIF, up to 5 MB.</small>
                </div>
              </div>
              <label>Or paste an image URL<input type="url" placeholder="https://…" value={product.imageUrl} onChange={(event) => setProduct({ ...product, imageUrl: event.target.value })} /></label>
            </div>
            <label>Brand / provider <span className="admin-help-text">Products with the same brand appear together, for example 9proxy.</span><input placeholder="9proxy" value={product.brand} onChange={(event) => setProduct({ ...product, brand: event.target.value })} /></label>
            <label>Category <span className="admin-help-text">This product appears under the matching navigation category.</span><select required value={product.category} onChange={(event) => setProduct({ ...product, category: event.target.value })}>{!productCategories.includes(product.category) && product.category && <option value={product.category}>{product.category} (existing category)</option>}{productCategories.map((categoryName) => <option key={categoryName} value={categoryName}>{categoryName}</option>)}</select></label>
            <div className="admin-form-row"><label>Discount % <span className="admin-help-text">Shown as a badge only; the set product price is not reduced.</span><input type="number" min="0" max="99" value={product.discountPercent} onChange={(event) => setProduct({ ...product, discountPercent: event.target.value })} /></label><label>Rating (0–5)<input type="number" min="0" max="5" step="0.1" value={product.rating} onChange={(event) => setProduct({ ...product, rating: event.target.value })} /></label><label>Review count<input type="number" min="0" step="1" value={product.reviewCount} onChange={(event) => setProduct({ ...product, reviewCount: event.target.value })} /></label></div>
            <label className="admin-checkbox"><input type="checkbox" checked={product.showInPopular} onChange={(event) => setProduct({ ...product, showInPopular: event.target.checked })} />Show in Popular Products</label>
            <label>Popular display order <span className="admin-help-text">Smaller numbers appear first.</span><input type="number" min="0" max="10000" step="1" value={product.popularOrder} onChange={(event) => setProduct({ ...product, popularOrder: event.target.value })} /></label>
            {isApiProduct ? <SupplierVariantEditor api={api} variants={product.variants} locationOptions={locationOptions} onChange={(variants) => setProduct((current) => ({ ...current, variants }))} /> : <fieldset className="admin-variant-editor">
              <legend>Variants {editingId ? "(edit plan details)" : "(required)"}</legend>
              <p className="admin-help-text">Set the price for each plan here, then paste its codes one per line. The number of codes is the plan&apos;s quantity, and each buyer gets their own code after payment.</p>
              {product.variants.map((variant, index) => <div className="admin-variant-row" key={variant.id || index}>
                <div className="admin-variant-plan-row">
                  <label>Capacity<input required type="number" min="0" step="0.1" value={variant.capacity || ""} placeholder="9" onChange={(event) => setProduct({ ...product, variants: product.variants.map((item, i) => i === index ? { ...item, capacity: event.target.value } : item) })} /></label>
                  <label>Unit<select value={variant.unit || "GB"} onChange={(event) => setProduct({ ...product, variants: product.variants.map((item, i) => i === index ? { ...item, unit: event.target.value } : item) })}><option value="GB">GB</option><option value="MB">MB</option><option value="IP">IP</option></select></label>
                  <label>USD price<input required type="number" min="0" step="0.01" value={variant.priceUsd || ""} placeholder="5" onChange={(event) => setProduct({ ...product, variants: product.variants.map((item, i) => i === index ? { ...item, priceUsd: event.target.value, price: event.target.value } : item) })} /></label>
                  <label>BDT price<input required type="number" min="0" step="0.01" value={variant.priceBdt || ""} placeholder="500" onChange={(event) => setProduct({ ...product, variants: product.variants.map((item, i) => i === index ? { ...item, priceBdt: event.target.value } : item) })} /></label>
                  <button type="button" className="admin-secondary admin-variant-remove" onClick={() => setProduct({ ...product, variants: product.variants.filter((_, i) => i !== index) })}>Remove</button>
                </div>
                {(() => {
                  const entered = parseCodes(variant.codesText);
                  const unique = new Set(entered).size;
                  const current = variant.id && !variant.legacyStock ? Number(variant.available || 0) : 0;
                  return <div className="admin-variant-codes-row">
                    <label>{variant.id ? "Add new codes" : "Codes"} <span className="admin-help-text">One code per line. Each line adds 1 to the quantity.</span><textarea rows={4} required={!variant.id} value={variant.codesText || ""} placeholder={"CODE-AAAA-1111\nCODE-BBBB-2222\nCODE-CCCC-3333"} onChange={(event) => setProduct({ ...product, variants: product.variants.map((item, i) => i === index ? { ...item, codesText: event.target.value } : item) })} /></label>
                    <p className="admin-variant-available">
                      {variant.id && variant.legacyStock
                        ? (entered.length ? `Switches to code stock: quantity = ${entered.length}` : `Old quantity stock: ${variant.available} available. Adding codes replaces it.`)
                        : variant.id ? `Quantity: ${current} available + ${entered.length} new = ${current + entered.length}` : `Quantity: ${entered.length}`}
                      {unique !== entered.length && <span className="admin-variant-duplicate"> · {entered.length - unique} duplicate line(s)</span>}
                    </p>
                  </div>;
                })()}
              </div>)}
              <button type="button" className="admin-secondary" onClick={() => setProduct({ ...product, variants: [...product.variants, { ...emptyVariant }] })}>Add variant</button>
            </fieldset>}
            {editingId && <label className="admin-checkbox"><input type="checkbox" checked={product.active} onChange={(event) => setProduct({ ...product, active: event.target.checked })} />Visible in catalog</label>}
            <div className="admin-form-actions"><button className="auth-submit" type="submit">{editingId ? "Save product" : "Add product"}</button>{editingId && <button type="button" className="admin-secondary" onClick={() => { setEditingId(""); setProduct(emptyProduct); }}>Cancel</button>}</div>
          </form>
          {editingId && !isApiProduct && <form className="admin-form admin-code-form" onSubmit={saveStock}>
            <h3>Set available quantity</h3>
            <p>Lower the number to remove unsold codes. To raise it, paste exactly that many new codes below (or add them in the variant above).</p>
            {product.variants.some((variant) => variant.id) && <label>Plan / variant<select value={stockVariantId} onChange={(event) => {
              const variantId = event.target.value;
              setStockVariantId(variantId);
              const variant = product.variants.find((item) => item.id === variantId);
              setStockQuantity(String(variant?.available || 0));
              setCodes("");
            }}>{product.variants.filter((variant) => variant.id).map((variant) => <option key={variant.id} value={variant.id}>{variant.name}{variant.legacyStock ? " (old: 1 shared code)" : ""}</option>)}</select></label>}
            <label>Available quantity<input type="number" min="0" max="10000" step="1" required value={stockQuantity} onChange={(event) => setStockQuantity(event.target.value)} /></label>
            {(!product.variants.length || !product.variants.find((item) => item.id === stockVariantId)?.legacyStock) && <label>New codes <span className="admin-help-text">One per line. Required only when increasing quantity.</span><textarea rows={5} value={codes} onChange={(event) => setCodes(event.target.value)} placeholder="Required only when increasing quantity" /></label>}
            <button type="submit" className="admin-secondary">Save quantity</button>
          </form>}</section>
          <section className="admin-card"><h2>Product inventory</h2><div className="admin-product-list">{products.map((item) => <article className="admin-product-row" key={item.id}><div className="admin-product-thumb">{item.imageUrl ? <img src={item.imageUrl} alt="" /> : (item.name?.trim()?.charAt(0).toUpperCase() || "P")}</div><div className="admin-product-info"><strong>{item.name}{item.source === "myproxyapi" && <span className="admin-api-tag">API</span>}</strong>{item.source === "myproxyapi"
              ? <><span>{item.category || "Other"} · {item.codeNumber} · automatic delivery from MyProxyApi</span>{item.variants?.map((variant) => <small key={variant._id}>{variant.name} · {variant.priceUsd > 0 ? `USD ${variant.priceUsd}` : "USD not set"} / {variant.priceBdt > 0 ? `BDT ${variant.priceBdt}` : "BDT not set"} · cost ${Number(variant.supplier?.costUsd || 0).toFixed(2)} · plan #{variant.supplier?.planId}, {variant.supplier?.period}, location {variant.supplier?.locations || "customer chooses"}</small>)}</>
              : <><span>{item.category || "Other"} · {item.codeNumber} · {item.currency} {item.price} · {item.stockAvailable} available / {item.stockReserved || 0} reserved / {item.stockSold} sold</span>{item.variants?.map((variant) => <small key={variant._id}>{variant.name} · {item.currency} {variant.price} · {variant.stockQuantity ?? variant.codes.filter((code) => code.status === "available").length} available</small>)}</>}<small>{item.active ? "Visible" : "Hidden"}{item.showInPopular ? ` · Popular #${item.popularOrder || 0}` : ""}</small></div><div className="admin-product-actions"><button type="button" className="admin-secondary" onClick={() => edit(item)}>Edit</button><button type="button" className="admin-delete" onClick={() => deleteProduct(item)}>Delete</button></div></article>)}{!products.length && <p className="admin-empty">No products yet.</p>}</div></section>
        </div></>}
        {tab === "Proxy settings" && can("orders") && <AdminProxySettings orders={orders} api={api} onChanged={(id, fields) => setOrders((current) => current.map((item) => item._id !== id ? item : { ...item, deliveredCodes: fields.deliveredCodes, deliveredCode: fields.deliveredCodes?.[0] || item.deliveredCode, ...(fields.proxyProtocol ? { supplierPlan: { ...item.supplierPlan, protocol: fields.proxyProtocol } } : {}) }))} />}
        {tab === "Orders" && can("orders") && <>{heldOrders.length > 0 && <section className="admin-card admin-held-orders"><h2>On hold — needs review <small>({heldOrders.length})</small></h2><p className="admin-help-text">Payments that failed, came in short or in the wrong coin, or that an admin put aside. Confirm delivers the codes (or orders the proxy); Decline cancels the order and puts the stock back.</p><OrderTable orders={heldOrders} onMarkPaid={markPaid} onCancel={cancelOrder} onHold={holdOrder} /></section>}{filterBar}<section className="admin-card"><h2>Orders <small>({filteredOrders.length})</small></h2><OrderTable key={JSON.stringify(orderFilter)} orders={filteredOrders} onMarkPaid={markPaid} onCancel={cancelOrder} onHold={holdOrder} onDelete={deleteOrder} supplierProps={{ api, onDone: async (text) => { setError(""); setMessage(text); await refresh(true); }, onError: (text) => { setMessage(""); setError(text); } }} emptyText={filterActive ? "No orders match these filters." : undefined} /></section></>}
        {tab === "Users" && can("users") && profileUserId ? <AdminUserProfile api={api} userId={profileUserId} onClose={closeProfile}
          onActivity={can("activity") ? (user) => { setProfileUserId(""); setActivityUser({ id: user.id, name: user.name, email: user.email }); setTab("Activity"); window.scrollTo({ top: 0, behavior: "smooth" }); } : null}
          onCredit={(user) => { setProfileUserId(""); creditRef.current?.pick(user.id); document.querySelector(".admin-wallet-credit")?.scrollIntoView({ behavior: "smooth" }); }} /> : null}
        {tab === "Users" && can("users") && <><AdminWalletCredit ref={creditRef} api={api} onCredited={() => refresh(true)} /><section className="admin-card"><h2>Users <small>({users.length})</small></h2><div className="admin-table-scroll"><table className="admin-table"><thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Purchases</th><th>Paid total</th><th>Purchase history</th><th>Joined</th><th>Status</th><th>Actions</th></tr></thead><tbody>{usersShown.rows.map((user) => <tr key={user.id} className={user.banned ? "is-banned" : undefined}><td><button type="button" className="admin-user-open" onClick={() => setProfileUserId(String(user.id))} title="Open profile and purchases">{user.name || "—"}</button>{user.repeatCustomer ? <span className="admin-repeat-badge" title={`${user.paidPurchases} paid purchases`}>Repeat · {user.paidPurchases}×</span> : null}<small className="admin-user-id" title="User id">{String(user.id)}</small></td><td><button type="button" className="admin-user-open is-email" onClick={() => setProfileUserId(String(user.id))}>{user.email}</button></td><td>{user.phone || "—"}</td><td>{user.orderCount}</td><td>{Object.entries(user.paidTotals || {}).length ? Object.entries(user.paidTotals).map(([currency, total]) => <small key={currency}>{currency} {Number(total).toFixed(2)}</small>) : "—"}</td><td><details className="admin-user-history"><summary>View {user.purchases?.length || 0}</summary><div>{user.purchases?.length ? user.purchases.map((purchase) => <article key={purchase.id}><strong>{purchase.productName}{purchase.variantName ? ` — ${purchase.variantName}` : ""} × {purchase.quantity}</strong><small>Invoice ID: {purchase.invoiceId || "—"}</small><span>{purchase.status} · {purchase.currency} {Number(purchase.amount).toFixed(2)}</span><time>{purchase.paidAt ? "Paid" : "Ordered"}: {new Date(purchase.paidAt || purchase.createdAt).toLocaleString()}</time></article>) : <p>No purchases yet.</p>}</div></details></td><td>{user.createdAt ? new Date(user.createdAt).toLocaleString() : "—"}</td><td>{user.isAdmin ? <span className="user-status is-admin">Admin</span> : user.banned ? <span className="user-status is-banned" title={user.banReason || undefined}>Banned{user.banReason && <small>{user.banReason}</small>}</span> : <span className="user-status">Active</span>}</td><td>{user.isAdmin ? <div className="admin-user-actions">{can("activity") && <button type="button" className="admin-secondary" onClick={() => { setActivityUser({ id: String(user.id), name: user.name || "", email: user.email || "" }); setTab("Activity"); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Activity</button>}{user.emailVerified && <button type="button" className="admin-secondary" onClick={() => { creditRef.current?.pick(String(user.id)); document.querySelector(".admin-wallet-credit")?.scrollIntoView({ behavior: "smooth" }); }}>Credit</button>}</div> : <div className="admin-user-actions">{can("activity") && <button type="button" className="admin-secondary" onClick={() => { setActivityUser({ id: String(user.id), name: user.name || "", email: user.email || "" }); setTab("Activity"); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Activity</button>}{user.emailVerified ? <button type="button" className="admin-secondary" onClick={() => { creditRef.current?.pick(String(user.id)); document.querySelector(".admin-wallet-credit")?.scrollIntoView({ behavior: "smooth" }); }}>Credit</button> : <small className="admin-help-text" title="Only verified users can receive credit">Not verified</small>}{user.banned ? <button type="button" className="admin-secondary" onClick={() => unbanUser(user)}>Unban</button> : <button type="button" className="admin-secondary is-warning" onClick={() => banUser(user)}>Ban</button>}<button type="button" className="admin-danger" onClick={() => deleteUser(user)}>Delete</button></div>}</td></tr>)}</tbody></table></div><Pagination page={usersShown.current} pages={usersShown.pages} total={users.length} perPage={USERS_PER_PAGE} label="Users pages" onPage={setUserPage} /></section></>}
        {tab === "Activity" && can("activity") && <AdminActivity key={activityUser?.id || "all"} api={api} focusUser={activityUser} />}
        {tab === "Coupons" && can("coupons") && <AdminCoupons api={api} products={products} />}
        {tab === "Reviews" && can("reviews") && <section className="admin-card"><h2>Product comments <small>({reviews.length})</small></h2><div className="admin-review-list">{reviews.map((review) => <article className="admin-review-card" key={`${review.productId}:${review.id}`}><header><div><strong>{review.productName}</strong><span>{review.userName} · {"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)} · ♥ {review.likeCount}</span></div><time>{review.createdAt ? new Date(review.createdAt).toLocaleString() : "—"}</time></header><p>{review.comment || <em className="admin-review-rating-only">Rating only, no written feedback</em>}</p><form className="admin-review-reply" onSubmit={(event) => saveReviewReply(event, review)}><label>Admin reply<textarea name="reply" rows={3} maxLength={1500} defaultValue={review.adminReply || ""} placeholder="Write a reply to this comment…" /></label><button type="submit" className="admin-secondary">Save reply</button><button type="button" className="admin-delete" onClick={() => deleteReview(review)}>Delete comment</button></form>{review.adminReply && <small className="admin-review-replied-by">Replied by {review.adminEmail || "admin"}{review.repliedAt ? ` · ${new Date(review.repliedAt).toLocaleString()}` : ""}</small>}</article>)}{!reviews.length && <p className="admin-empty">No product comments yet.</p>}</div></section>}
        {tab === "Product history" && can("product_history") && <section className="admin-card"><h2>Product activity <small>({productActivity?.length || 0})</small></h2><p>Product add, edit, delete, stock renewal, and cancellation events, with the admin and exact time.</p><div className="admin-table-scroll"><table className="admin-table"><thead><tr><th>Product</th><th>Action</th><th>Admin</th><th>Details</th><th>Date and time</th></tr></thead><tbody>{(productActivity || []).map((entry) => <tr key={entry._id}><td>{entry.productName}</td><td>{({ added: "Added", edited: "Edited", deleted: "Deleted", stock_renewed: "Stock renewed", codes_added: "Codes added", order_cancelled: "Order cancelled — stock returned" })[entry.action] || entry.action}</td><td>{entry.adminEmail}</td><td>{entry.details || "—"}</td><td>{entry.createdAt ? new Date(entry.createdAt).toLocaleString() : "—"}</td></tr>)}</tbody></table>{!productActivity?.length && <p className="admin-empty">No product activity recorded yet.</p>}</div></section>}
        {tab === "Blogs" && can("blogs") && <AdminBlogs api={api} />}
        {tab === "SEO" && can("seo") && <AdminSeo api={api} />}
        {tab === "Admins" && access?.owner && <AdminLinks api={api} />}
        {tab === "Admins" && can("admins") && <AdminAccess api={api} admins={admins} access={access} onChanged={(text) => { setError(""); setMessage(text); return refresh(true); }} />}
      </>}
    </div>
    {cropImage && <div className="admin-crop-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !imageUploading) { URL.revokeObjectURL(cropImage.src); setCropImage(null); } }}>
      <section className="admin-crop-dialog" role="dialog" aria-modal="true" aria-labelledby="admin-crop-title">
        <header><div><h2 id="admin-crop-title">Crop product image</h2><p>Drag to move. Zoom out to fit the whole image with white space around it, or zoom in to crop.</p></div><button type="button" aria-label="Close cropper" disabled={imageUploading} onClick={() => { URL.revokeObjectURL(cropImage.src); setCropImage(null); }}>×</button></header>
        <div ref={cropStage} className="admin-crop-stage" onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); cropDrag.current = { x: event.clientX, y: event.clientY, ...cropOffset }; }} onPointerMove={moveCrop} onPointerUp={() => { cropDrag.current = null; }} onPointerCancel={() => { cropDrag.current = null; }}>
          <img draggable="false" src={cropImage.src} alt="Crop preview" style={{ width: cropImage.width * cropImage.baseScale * cropZoom, height: cropImage.height * cropImage.baseScale * cropZoom, left: cropOffset.x, top: cropOffset.y }} />
        </div>
        <label className="admin-crop-zoom">Zoom <input type="range" min="0.3" max="3" step="0.01" value={cropZoom} onChange={(event) => { const next = Number(event.target.value); const oldScale = cropImage.baseScale * cropZoom; const scale = cropImage.baseScale * next; setCropZoom(next); setCropOffset((current) => clampCrop({ x: 160 - (160 - current.x) * scale / oldScale, y: 160 - (160 - current.y) * scale / oldScale }, cropImage, next)); }} /></label>
        <footer><button type="button" className="admin-secondary" disabled={imageUploading} onClick={() => { URL.revokeObjectURL(cropImage.src); setCropImage(null); }}>Cancel</button><button type="button" className="auth-submit" disabled={imageUploading} onClick={confirmCrop}>{imageUploading ? "Uploading…" : "Crop & upload"}</button></footer>
      </section>
    </div>}
  </main>;
}

const ORDERS_PER_PAGE = 20;
const USERS_PER_PAGE = 20;
// Delivered codes or proxy lines: the first one with a copy button, the rest folded away.
function DeliveredCodes({ codes }) {
  const [copied, setCopied] = useState("");
  if (!codes.length) return <span className="admin-order-muted">—</span>;
  const copy = async (text, key) => {
    try { await navigator.clipboard.writeText(text); setCopied(key); window.setTimeout(() => setCopied((current) => current === key ? "" : current), 1400); } catch { /* clipboard blocked */ }
  };
  const line = (code, index) => <div className="admin-code-line" key={`${index}:${code}`}><code title={code}>{code}</code><button type="button" onClick={() => copy(code, String(index))}>{copied === String(index) ? "Copied" : "Copy"}</button></div>;
  return <div className="admin-codes">
    {line(codes[0], 0)}
    {codes.length > 1 && <details><summary>+{codes.length - 1} more · <span onClick={(event) => { event.preventDefault(); copy(codes.join("\n"), "all"); }}>{copied === "all" ? "copied all" : "copy all"}</span></summary>{codes.slice(1).map((code, index) => line(code, index + 1))}</details>}
  </div>;
}

function OrderTable({ orders, onMarkPaid, onCancel, onHold, onDelete, supplierProps, perPage = ORDERS_PER_PAGE, emptyText = "No orders yet." }) {
  const [page, setPage] = useState(1);
  const { pages, current, rows: shown } = paginate(orders, page, perPage);
  const pendingAction = (order) => <>
    <button type="button" className="admin-confirm" onClick={() => onMarkPaid(order)}>{order.source === "myproxyapi" ? "Confirm & order proxy" : "Confirm & deliver"}</button>
    {onCancel && <button type="button" className="admin-cancel-order" onClick={() => onCancel(order)}>Decline & restock</button>}
    {onHold && <button type="button" className="admin-hold-order" onClick={() => onHold(order)}>{order.onHold ? "Release hold" : "Hold"}</button>}
  </>;
  return <div className="admin-orders">
    <div className="admin-table-scroll"><table className="admin-table admin-order-table"><thead><tr><th>Order</th><th>Customer</th><th>Product</th><th>Amount</th><th>Status</th><th>Delivery</th><th>Actions</th></tr></thead><tbody>{shown.map((order) => {
      const codes = order.deliveredCodes?.length ? order.deliveredCodes : order.deliveredCode ? [order.deliveredCode] : [];
      const telegram = String(order.userId || "").startsWith("telegram:");
      const held = order.onHold && order.status === "pending";
      const statusLabel = order.source === "myproxyapi" && order.status === "processing" ? (order.supplierError ? "Paid — delivery failed" : "Paid — ordering proxies") : order.source === "myproxyapi" && order.status === "paid" && order.supplierDeliveryPending ? "Paid — waiting for proxies" : order.status === "cancelled" && order.paymentFailure ? "Payment failed" : order.status === "cancelled" ? "Cancelled" : held ? "On hold" : order.status === "pending" ? "Pending" : order.status === "paid" ? "Paid" : order.status;
      return <tr key={order._id} className={held ? "is-held" : undefined}>
        <td className="admin-order-id" data-label="Order"><strong>#{String(order._id).slice(-7).toUpperCase()}</strong><small>{order.invoiceId}</small><small>{new Date(order.createdAt).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" })}</small></td>
        <td className="admin-order-customer" data-label="Customer"><span className="admin-order-name">{order.userName || "—"}{telegram && <span className="admin-api-tag admin-telegram-tag">Telegram</span>}</span><small title={order.userEmail}>{telegram ? `Telegram ID ${String(order.userId).slice(9)}` : order.userEmail}</small></td>
        <td className="admin-order-product" data-label="Product"><span className="admin-order-name">{order.productName}{order.source === "myproxyapi" && <span className="admin-api-tag">API</span>}{order.renewOf && <span className="admin-api-tag">Renewal</span>}</span><small title={order.variantName || order.codeNumber}>{order.variantName || order.codeNumber}</small></td>
        <td className="admin-order-amount" data-label="Amount"><strong>{order.currency} {Number(order.amount).toFixed(2)}</strong><small>Qty {order.quantity || 1}{order.discount > 0 ? ` · ${order.couponCode} −${Number(order.discount).toFixed(2)}` : ""}</small>{order.paymentMethod && <span className={`admin-pay-method is-${order.paymentMethod}`}>{PAYMENT_METHOD_LABEL[order.paymentMethod] || order.paymentMethod}{order.cryptomusPayerCurrency ? ` · ${order.cryptomusPayerCurrency}` : ""}{order.paymentMethod === "zinipay" && order.zinipayPaymentChannel ? ` · ${CHANNEL_LABEL[order.zinipayPaymentChannel] || order.zinipayPaymentChannel}` : ""}</span>}</td>
        <td className="admin-order-status" data-label="Status"><span className={`order-status order-status-${order.status}${order.paymentFailure ? " is-failed" : ""}${held ? " is-held" : ""}`}>{statusLabel}</span>
          {held && order.holdReason && <small className="admin-hold-reason" title={order.holdReason}>{order.holdReason}{order.heldBy && order.heldBy !== "system" ? ` · by ${order.heldBy}` : ""}</small>}
          {order.paymentFailure && <small className="admin-payment-failure" title={order.paymentFailure}>{order.paymentFailure}</small>}
          {order.cryptomusTxid && <small className="admin-txid" title={order.cryptomusTxid}>Tx {order.cryptomusTxid}</small>}
          {order.binanceTransactionId && <small className="admin-txid" title={order.binanceTransactionId}>Binance {order.binanceTransactionId}</small>}
        </td>
        <td className="admin-order-delivery" data-label="Delivery"><DeliveredCodes codes={codes} />{order.source === "myproxyapi" && supplierProps && <SupplierOrderActions order={order} {...supplierProps} />}</td>
        <td className="admin-order-actions-cell" data-label="Actions"><div className="admin-order-actions">
          {order.status === "pending" && onMarkPaid && pendingAction(order)}
          {order.status === "paid" && <button type="button" className="admin-order-btn" onClick={() => downloadInvoicePdf(order)}>Invoice PDF</button>}
          {onDelete && order.status !== "processing" && <button type="button" className="admin-order-btn is-danger" onClick={() => onDelete(order)}>Delete</button>}
        </div></td>
      </tr>;
    })}</tbody></table>{!orders.length && <p className="admin-empty">{emptyText}</p>}</div>
    <Pagination page={current} pages={pages} total={orders.length} perPage={perPage} label="Orders pages" onPage={setPage} />
  </div>;
}
