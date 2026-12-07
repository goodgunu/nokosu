import Image from "next/image";

export function Wordmark({ height = 28 }: { height?: number }) {
  const width = Math.round(height * (925 / 361));
  // preload はヒーロー画像だけにする。React 19 は lazy でも low でもない img を自動で preload するので、
  // ロゴは eager のまま fetchPriority="low" にする（見た目・大きさは同じ、LCPの取り合いをしない）
  return <Image src="/wordmark.png" alt="のこす" width={width} height={height} loading="eager" fetchPriority="low" />;
}

export function Mark({ size = 40 }: { size?: number }) {
  const inner = Math.round(size * 0.78);
  return (
    <span
      className="grid shrink-0 place-items-center overflow-hidden rounded-xl"
      style={{ width: size, height: size, background: "#E4682C" }}
    >
      <Image src="/mark.png" alt="" width={inner} height={inner} />
    </span>
  );
}
