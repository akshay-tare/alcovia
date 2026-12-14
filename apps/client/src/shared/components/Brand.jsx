/**
 * Brand — reusable client component.
 *
 * Shared presentation keeps common onboarding and app interactions consistent without coupling separate routes.
 */

export default function Brand() {
  return (
    <div className="brand">
      <img
        src="/alcovia-horizontal.svg"
        alt="Alcovia"
        style={{
          width: 172,
          height: 58,
        }}
      />
    </div>
  );
}
