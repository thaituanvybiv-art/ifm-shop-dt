const fallbackHost = typeof window !== "undefined" && window.location.hostname ? window.location.hostname : "localhost";
const apiBaseUrl = (
  import.meta.env.VITE_API_URL?.trim() ||
  `http://${fallbackHost}:5000/api`
).replace(/\/+$/, "");

const backendOrigin = new URL(apiBaseUrl).origin;

export function resolveImageUrl(
  value: string | null | undefined,
): string | null {
  const image = value?.trim();

  if (!image) {
    return null;
  }

  // URL ảnh bên ngoài.
  if (/^(https?:|data:|blob:)/i.test(image)) {
    return image;
  }

  // Đường dẫn tương đối do Backend cung cấp.
  if (image.startsWith("/")) {
    return `${backendOrigin}${image}`;
  }

  return `${backendOrigin}/${image}`;
}