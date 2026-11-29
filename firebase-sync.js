// firebase-sync.js
// ملف الربط السحابي الكامل لمنصة برق إكسبريس — دكرنس (العميل + المطعم + كابتن برق)

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getFirestore,
  collection,
  addDoc,
  doc,
  updateDoc,
  onSnapshot,
  query,
  where,
  orderBy,
  runTransaction,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// استبدل apiKey و appId بالقيم الكاملة من إعدادات التطبيق في Firebase Console
export const firebaseConfig = {
  apiKey: "AIzaSyDjzWhwRoQQ...",
  authDomain: "captain-barq-f1829.firebaseapp.com",
  databaseURL: "https://captain-barq-f1829-default-rtdb.firebaseio.com",
  projectId: "captain-barq-f1829",
  storageBucket: "captain-barq-f1829.firebasestorage.app",
  messagingSenderId: "614107449437",
  appId: "1:614107449437:web:..."
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);

const ordersCollection = collection(db, "orders");

// 1. إنشاء طلب جديد من تطبيق العميل (index.html)
export async function createOrder(orderPayload) {
  const docRef = await addDoc(ordersCollection, {
    category: orderPayload.category || "مطاعم",
    vendorName: orderPayload.vendorName || "مطعم البرق دكرنس",
    pickupArea: orderPayload.pickupArea || "مدينة دكرنس",
    deliveryArea: orderPayload.deliveryArea || "دكرنس",
    customerName: orderPayload.customerName || "عميل برق إكسبريس",
    customerPhone: orderPayload.customerPhone || "",
    items: orderPayload.items || [],
    orderTotal: Number(orderPayload.orderTotal || 0),
    deliveryFee: Number(orderPayload.deliveryFee || 20),
    paymentMethod: orderPayload.paymentMethod || "cash",
    notes: orderPayload.notes || "",
    status: "pending_vendor",
    captainId: null,
    captainName: null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
  return docRef.id;
}

// 2. متابعة حالة طلب محدد لحظياً في تطبيق العميل (index.html)
export function listenToSingleOrder(orderId, onUpdate) {
  const orderDoc = doc(db, "orders", orderId);
  return onSnapshot(orderDoc, (snapshot) => {
    if (snapshot.exists()) {
      onUpdate({ id: snapshot.id, ...snapshot.data() });
    }
  });
}

// 3. متابعة طلبات متجر معين لحظياً في لوحة المطعم (vendor.html)
export function listenToVendorOrders(vendorName, onUpdate) {
  const q = query(
    ordersCollection,
    where("vendorName", "==", vendorName),
    orderBy("createdAt", "desc")
  );
  return onSnapshot(q, (snapshot) => {
    const orders = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
    onUpdate(orders);
  });
}

// 4. تحديث حالة الطلب من لوحة المطعم (preparing / ready_for_captain / rejected)
export async function updateVendorOrderStatus(orderId, nextStatus) {
  const orderDoc = doc(db, "orders", orderId);
  await updateDoc(orderDoc, {
    status: nextStatus,
    updatedAt: serverTimestamp()
  });
}

// 5. متابعة الطلبات الجاهزة للاستلام لحظياً في تطبيق كابتن برق (captain.html)
export function listenToReadyOrders(onUpdate) {
  const q = query(
    ordersCollection,
    where("status", "==", "ready_for_captain"),
    orderBy("createdAt", "desc")
  );
  return onSnapshot(q, (snapshot) => {
    const orders = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
    onUpdate(orders);
  });
}

// 6. متابعة الطلبات المقبولة بواسطة كابتن معين لحظياً
export function listenToCaptainActiveOrders(captainId, onUpdate) {
  const q = query(
    ordersCollection,
    where("captainId", "==", captainId),
    orderBy("updatedAt", "desc")
  );
  return onSnapshot(q, (snapshot) => {
    const orders = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
    onUpdate(orders);
  });
}

// 7. قبول الطلب من كابتن برق بأمان باستخدام Transaction لمنع قبول كابتنين لنفس الطلب
export async function acceptOrderByCaptain(orderId, captain) {
  const orderDoc = doc(db, "orders", orderId);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(orderDoc);
    if (!snap.exists()) {
      throw new Error("الطلب غير موجود");
    }
    const current = snap.data();
    if (current.status !== "ready_for_captain") {
      throw new Error("تم قبول هذا الطلب بواسطة كابتن آخر");
    }
    tx.update(orderDoc, {
      status: "accepted",
      captainId: captain?.id || "captain-1",
      captainName: captain?.name || "كابتن برق",
      updatedAt: serverTimestamp()
    });
  });
}

// 8. تحديث مراحل التوصيل من كابتن برق (picked_up / on_the_way / delivered)
export async function updateCaptainDeliveryStatus(orderId, nextStatus) {
  const orderDoc = doc(db, "orders", orderId);
  await updateDoc(orderDoc, {
    status: nextStatus,
    updatedAt: serverTimestamp()
  });
}

