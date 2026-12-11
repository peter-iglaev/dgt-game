export function Sign({ code, size = 120 }: { code: string; size?: number }) {
  return (
    <img
      src={`/signs/${code}.jpg`}
      alt={`Sign ${code}`}
      width={size}
      height={size}
      style={{ objectFit: "contain", width: size, height: size, maxWidth: "45vw" }}
    />
  );
}
