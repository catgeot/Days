export default function AuthFieldHint({ id, children }) {
  if (!children) return null;
  return (
    <p id={id} role="alert" className="text-xs text-red-600 font-medium break-keep px-0.5">
      {children}
    </p>
  );
}
