const WHATSAPP_NUMBER = "6282170276076";

const navToggle = document.getElementById("navToggle");
const mainNav = document.getElementById("mainNav");
const siteHeader = document.getElementById("siteHeader");

navToggle?.addEventListener("click", () => {
  const isOpen = mainNav.classList.toggle("is-open");
  navToggle.setAttribute("aria-expanded", String(isOpen));
});

mainNav?.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    mainNav.classList.remove("is-open");
    navToggle?.setAttribute("aria-expanded", "false");
  });
});

if (siteHeader && !siteHeader.classList.contains("is-solid")) {
  const onScroll = () => siteHeader.classList.toggle("is-solid", window.scrollY > 80);
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });
}

const bookingForm = document.querySelector("#bookingForm");

bookingForm?.addEventListener("submit", (event) => {
  event.preventDefault();

  const data = new FormData(bookingForm);
  const message = [
    "Halo Tri Two Rental, saya mau pesan mobil dengan sopir.",
    "",
    `Nama: ${data.get("nama")}`,
    `Keperluan: ${data.get("layanan")}`,
    `Paket: ${data.get("paket")}`,
    `Jumlah hari: ${data.get("hari")}`,
    `Tanggal berangkat: ${data.get("tanggal")}`,
    `Jam berangkat: ${data.get("jam")}`,
    `Titik jemput: ${data.get("jemput")}`,
    `Tujuan: ${data.get("tujuan")}`,
    `Catatan: ${data.get("catatan") || "-"}`,
  ].join("\n");

  const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
  window.open(url, "_blank", "noopener,noreferrer");
});
