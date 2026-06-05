# beauty-logs

브라우저 콘솔에 라벨 뱃지가 붙은 로그를 출력하는 TypeScript 라이브러리입니다.

```ts
import { blog } from "@tftkit/beauty-logs";

blog.log("기본 로그");
```

## 기본 사용법

```ts
import { blog } from "@tftkit/beauty-logs";

blog.log("일반 로그");
blog.info("정보 로그");
blog.debug("디버그 로그");
blog.warn("경고 로그");
blog.error("에러 로그");

blog.log({ userId: 1, name: "Kim" });
blog.error(new Error("로그인 실패"));
```

라벨 색상을 지정하지 않으면 라벨 문자열을 해시해서 기본 뱃지 색상을 자동 생성합니다. 같은 라벨은 항상 같은 색으로 표시됩니다.

또는 직접 namespace 로그 객체를 만들 수 있습니다.

```ts
import { create } from "@tftkit/beauty-logs";

const authLog = create("Auth", {
  color: "#E74C3C",
});

authLog.log("로그인 완료");
```

## 전역 설정

`configure(...)`는 전체 기본값과 namespace별 기본값을 설정합니다.

```ts
import { configure } from "@tftkit/beauty-logs";

configure({
  color: "#14b8a6",
  textColor: "#e5e7eb",
  box: true,
  level: "debug",
  timestamp: true,
  labelFormat: "badge",
  methods: {
    warn: { color: "#facc15", textColor: "#facc15" },
    error: { color: "#ef4444", textColor: "#ef4444" },
  },
  namespaces: {
    Auth: { color: "#E74C3C" },
    Cart: { color: "#2ECC71", enabled: false },
    API: { color: "#3498DB" },
  },
});
```

`level`은 출력할 최소 레벨입니다.

```ts
configure({
  level: "warn",
});
```

위 설정에서는 `debug`, `info`, `log`는 숨기고 `warn`, `error`만 출력합니다.

`timestamp: true`를 주면 로그 맨 뒤에 `HH:mm:ss` 시간이 별도 박스 스타일로 붙습니다.

```ts
configure({
  timestamp: true,
});
```

`labelFormat`은 `"badge"` 또는 `"plain"`을 사용할 수 있습니다.

```ts
configure({
  labelFormat: "plain",
});
```

개별 로그에서는 `plain: true`로도 뱃지를 끌 수 있습니다.

```ts
blog.log("plain 로그", { plain: true });
```

`debug(...)`는 브라우저 DevTools에서 숨겨지는 일을 줄이기 위해 내부 출력은 `console.log(...)`를 사용합니다. 스타일과 레벨 필터링은 `debug` 설정을 그대로 따릅니다.

`color`는 라벨 뱃지의 기본 배경색입니다. 더 명확하게 쓰고 싶으면 `labelColor`를 사용해도 됩니다. 둘 다 지정하지 않으면 라벨 값에서 해시 색상을 생성합니다.

```ts
configure({
  labelColor: "#14b8a6",
});
```

`methods`로 `debug`, `info`, `log`, `warn`, `error`의 스타일을 따로 설정할 수 있습니다. 설정하지 않은 메서드는 기본 로그 스타일과 같은 방식으로 출력됩니다.

```ts
configure({
  methods: {
    warn: {
      box: true,
      color: "#facc15",
      textColor: "#facc15",
    },
    error: {
      color: "#ef4444",
      textColor: "#ef4444",
    },
  },
});
```

## Namespace 설정

`create("Auth")`는 `configure(...)`에 등록된 `namespaces.Auth` 설정을 사용합니다.

```ts
const authLog = create("Auth");

authLog.log("로그인 완료");
authLog.warn("토큰 만료 예정");
authLog.error("로그인 실패");
```

개별 객체에만 설정을 덮어쓸 수도 있습니다.

```ts
const authLog = create("Auth", {
  color: "#8b5cf6",
  textColor: "#ffffff",
  methods: {
    error: { color: "#ef4444", textColor: "#ef4444" },
  },
});
```

## 그룹 로그

`group(...)`은 콜백을 받아서 그룹을 열고, 콜백이 끝나면 자동으로 그룹을 닫습니다.

```ts
authLog.group("로그인 플로우", () => {
  authLog.log("세션 확인");
  authLog.warn("토큰 만료 예정");
  authLog.log("로그인 완료");
});
```

중간에 에러가 나도 `finally`로 `console.groupEnd()`를 실행합니다.

```ts
authLog.group("로그인 플로우", () => {
  authLog.log("세션 확인");
  throw new Error("로그인 실패");
});
```

비동기 작업도 지원합니다.

```ts
await authLog.group("API 요청", async () => {
  authLog.log("요청 시작");
  await fetch("/api/me");
  authLog.log("요청 완료");
});
```

`time: true`를 주면 그룹이 끝날 때 걸린 시간을 별도 박스 스타일로 출력합니다.

```ts
await authLog.group(
  "API 요청",
  async () => {
    await fetch("/api/me");
  },
  { time: true },
);
```

`catchError: true`를 주면 콜백 안에서 발생한 에러를 `error` 로그로 출력하고 다시 던지지 않습니다. 이 경우에도 그룹은 항상 닫힙니다.

```ts
authLog.group(
  "로그인 플로우",
  () => {
    throw new Error("로그인 실패");
  },
  { catchError: true },
);
```

## 기타 출력

`once: true`는 같은 라벨과 같은 값을 한 번만 출력합니다.

```ts
blog.log("앱 초기화", { once: true });

authLog.warn("중복 경고", { once: true });
authLog.warn("중복 경고", { once: true });
```

`table(...)`은 라벨 로그를 찍은 뒤 `console.table(...)`로 데이터를 출력합니다.

```ts
authLog.table([
  { id: 1, name: "Kim" },
  { id: 2, name: "Lee" },
]);
```

Node.js처럼 `%c` CSS 스타일을 지원하지 않는 환경에서는 ANSI escape 색상으로 출력합니다. 라벨 색상과 문자열 메시지 색상은 CLI에서도 적용됩니다.

CLI 색상 변환은 `#rgb`, `#rrggbb`, `rgb(...)`, `rgba(...)` 형식을 지원합니다. `"red"` 같은 CSS 색상 이름은 별도 매핑하지 않습니다.

```ts
blog.log({ a: 1 }, {
  label: "CLI",
  textColor: "#ff0000",
});
```

`textColor`를 지정하지 않으면 메시지는 터미널 기본색으로 출력됩니다.

## 개별 로그 옵션

로그 호출마다 색상이나 라벨을 덮어쓸 수 있습니다.

```ts
authLog.log("세션 갱신", {
  box: true,
  color: "#facc15",
});

authLog.log({ userId: 1 }, {
  box: true,
});

authLog.log("관리자 로그인", {
  label: "Admin",
  labelColor: "#111827",
});
```

## 뱃지 텍스트 명도

`labelTextColor`를 직접 지정하지 않으면 라벨 텍스트 색상은 라벨 배경색의 명도를 기준으로 자동 결정됩니다.

계산식은 W3C 상대 휘도 공식을 사용합니다.

```txt
L = 0.2126R + 0.7152G + 0.0722B
```

판정 기준:

```txt
L >= 0.3  텍스트 검정
L <  0.3  텍스트 흰색
```

```ts
authLog.log("어두운 라벨", {
  labelColor: "#111827",
});

authLog.log("밝은 라벨", {
  labelColor: "#a3e635",
});
```

자동 명도 계산은 `#rgb`, `#rrggbb`, `rgb(...)`, `rgba(...)` 형식의 라벨 배경색을 기준으로 동작합니다.

## API

### `configure(options)`

전역 설정을 변경합니다.

```ts
configure({
  color: "#14b8a6",
  textColor: "#e5e7eb",
  namespaces: {
    Auth: { color: "#E74C3C" },
  },
});
```

### `create(namespace, options?)`

namespace별 로그 객체를 만듭니다.

```ts
const authLog = create("Auth");
authLog.log("로그인 완료");
```

### `blog.log(value, options?)`

기본 로그 객체로 출력합니다.

```ts
blog.log("기본 로그");
blog.log({ ok: true });
```

### `blog.group(message, callback, options?)`

그룹을 열고 콜백 실행 후 자동으로 닫습니다.

```ts
blog.group("작업", () => {
  blog.log("시작");
  blog.log("완료");
});
```

## 타입

```ts
type BlogStyleOptions = {
  box?: boolean;
  enabled?: boolean;
  label?: string;
  color?: string;
  plain?: boolean;
  labelFormat?: LabelFormat;
  labelColor?: string;
  labelTextColor?: string;
  level?: LogLevelFilter;
  once?: boolean;
  timestamp?: boolean;
  textColor?: string;
};

type BlogConfig = BlogStyleOptions & {
  methods?: Partial<Record<LogLevel, LogStyleConfig>>;
  namespaces?: Record<string, NamespaceConfig>;
};

type NamespaceConfig = BlogStyleOptions & {
  methods?: Partial<Record<LogLevel, LogStyleConfig>>;
};

type BlogOptions = BlogStyleOptions;

type BlogGroupOptions = BlogOptions & {
  catchError?: boolean;
  time?: boolean;
};

type BlogLogMethod = (value: unknown, options?: BlogOptions) => void;

type LogLevel = "debug" | "error" | "info" | "log" | "warn";

type LogLevelFilter = LogLevel | "silent";

type LabelFormat = "badge" | "plain";

type LogStyleConfig = BlogStyleOptions;
```

## 로컬 테스트

라이브러리 프로젝트에서:

```bash
npm run build
```

사용할 프로젝트가 pnpm 프로젝트라면 사용할 프로젝트에서:

```bash
pnpm link "C:\Users\knp\Desktop\내 파일\project\beauty-logs"
```

사용할 프로젝트가 npm 프로젝트라면 라이브러리 프로젝트에서:

```bash
npm run build
npm link
```

그다음 사용할 프로젝트에서:

```bash
npm link @tftkit/beauty-logs
```

## 개발

```bash
npm install
npm run build
```

수정할 때마다 자동으로 빌드하려면:

```bash
npm run build -- --watch
```

## 배포 전 확인

```bash
npm pack --dry-run
```

실제 패키지 파일로 테스트하려면:

```bash
npm run build
npm pack
```

사용 프로젝트에서 생성된 `.tgz` 파일을 설치합니다.

```bash
pnpm add "C:\Users\knp\Desktop\내 파일\project\beauty-logs\tftkit-beauty-logs-1.0.0.tgz"
```

## npm 배포

```bash
npm login
npm run build
npm publish --access public
```
