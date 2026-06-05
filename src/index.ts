type LogLevel = "debug" | "error" | "info" | "log" | "warn";
type LogLevelFilter = LogLevel | "silent";
type LabelFormat = "badge" | "plain";

type BlogStyleOptions = {
  box?: boolean;
  color?: string;
  enabled?: boolean;
  label?: string;
  labelColor?: string;
  labelFormat?: LabelFormat;
  labelTextColor?: string;
  level?: LogLevelFilter;
  once?: boolean;
  plain?: boolean;
  timestamp?: boolean;
  textColor?: string;
};

type LogStyleConfig = BlogStyleOptions;
type BlogOptions = BlogStyleOptions;

type BlogGroupOptions = BlogOptions & {
  catchError?: boolean;
  time?: boolean;
};

type BlogGroupCallback<T> = () => T | Promise<T>;
type BlogLogMethod = (value: unknown, options?: BlogOptions) => void;

type NamespaceConfig = BlogStyleOptions & {
  methods?: Partial<Record<LogLevel, LogStyleConfig>>;
};

type BlogConfig = BlogStyleOptions & {
  methods?: Partial<Record<LogLevel, LogStyleConfig>>;
  namespaces?: Record<string, NamespaceConfig>;
};

type InternalBlogConfig = Required<
  Pick<
    BlogStyleOptions,
    "box" | "enabled" | "label" | "labelFormat" | "level" | "once" | "plain" | "timestamp" | "textColor"
  >
> &
  Omit<BlogStyleOptions, "box" | "enabled" | "label" | "labelFormat" | "level" | "once" | "plain" | "timestamp" | "textColor"> & {
    methods: Partial<Record<LogLevel, LogStyleConfig>>;
    namespaces: Record<string, NamespaceConfig>;
  };

type Blog = {
  config: (options: NamespaceConfig) => void;
  create: {
    (namespace: string, options?: NamespaceConfig): Blog;
    (options?: NamespaceConfig): Blog;
  };
  debug: BlogLogMethod;
  error: BlogLogMethod;
  info: BlogLogMethod;
  group: <T>(
    message: string,
    callback: BlogGroupCallback<T>,
    options?: BlogGroupOptions,
  ) => T | Promise<T>;
  log: BlogLogMethod;
  table: (value: unknown, options?: BlogOptions) => void;
  warn: BlogLogMethod;
};

type Rgb = {
  r: number;
  g: number;
  b: number;
};

type ResolvedLogOptions = {
  enabled: boolean;
  label: string;
  labelColor: string;
  labelStyle: string;
  labelText: string;
  labelTextColor: string;
  messageColor: string;
  messageStyle: string;
  once: boolean;
  prefix: string;
  prefixTemplate: string;
  timestampText: string;
};

const config: InternalBlogConfig = {
  box: false,
  enabled: true,
  label: "blog",
  labelFormat: "badge",
  level: "debug",
  methods: {},
  namespaces: {},
  once: false,
  plain: false,
  timestamp: false,
  textColor: "",
};

const levelPriority: Record<LogLevelFilter, number> = {
  debug: 10,
  info: 20,
  log: 30,
  warn: 40,
  error: 50,
  silent: Number.POSITIVE_INFINITY,
};

const onceKeys = new Set<string>();

const timeStyle =
  "background:#eef2ff;color:#4338ca;border:1px solid #c7d2fe;padding:0 3px;border-radius:4px;font-weight:700;";
const timestampStyle =
  "background:#f8fafc;color:#475569;border:1px solid #cbd5e1;padding:0 3px;border-radius:4px;font-weight:700;";
const ansiReset = "\x1b[0m";

const defineConfig = (options: BlogConfig) => options;

const configure = (options: BlogConfig) => {
  mergeIntoConfig(config, options);
};

const create = (
  namespaceOrOptions?: string | NamespaceConfig,
  options: NamespaceConfig = {},
): Blog => {
  const namespace =
    typeof namespaceOrOptions === "string" ? namespaceOrOptions : undefined;
  const localConfig =
    typeof namespaceOrOptions === "string" ? options : (namespaceOrOptions ?? {});

  const write = (method: LogLevel, value: unknown, options: BlogOptions = {}) => {
    const resolved = resolveLogOptions(method, namespace, localConfig, options);

    if (!resolved.enabled || shouldSkipOnce(resolved, value, options)) {
      return;
    }

    writeValue(method, resolved, value);
  };

  const writeExtra = (
    method: LogLevel,
    message: string,
    extraMessages: string[],
    extraStyles: string[],
    options: BlogOptions = {},
  ) => {
    const resolved = resolveLogOptions(method, namespace, localConfig, options);

    if (!resolved.enabled) {
      return;
    }

    writeMessageWithExtras(method, resolved, message, extraMessages, extraStyles);
  };

  return {
    config: (options: NamespaceConfig) => {
      mergeIntoNamespaceConfig(localConfig, options);
    },

    create,

    debug: (value: unknown, options: BlogOptions = {}) => {
      write("debug", value, options);
    },

    error: (value: unknown, options: BlogOptions = {}) => {
      write("error", value, options);
    },

    info: (value: unknown, options: BlogOptions = {}) => {
      write("info", value, options);
    },

    group: <T>(
      message: string,
      callback: BlogGroupCallback<T>,
      options: BlogGroupOptions = {},
    ) => {
      const resolved = resolveLogOptions("log", namespace, localConfig, options);

      if (!resolved.enabled) {
        return callback();
      }

      const startedAt = getNow();
      openGroup(resolved, message);

      const end = () => {
        if (options.time === true) {
          writeExtra(
            "log",
            `End ${message}`,
            [formatDuration(getNow() - startedAt)],
            [timeStyle],
            { ...options, label: resolved.label },
          );
        } else {
          write("log", `End ${message}`, { ...options, label: resolved.label });
        }

        console.groupEnd();
      };

      try {
        const result = callback();

        if (isPromiseLike(result)) {
          return result
            .catch((error: unknown) => {
              if (options.catchError === true) {
                write("error", error, options);
                return undefined as T;
              }

              throw error;
            })
            .finally(end);
        }

        end();
        return result;
      } catch (error) {
        if (options.catchError === true) {
          write("error", error, options);
          end();
          return undefined as T;
        }

        end();
        throw error;
      }
    },

    log: (value: unknown, options: BlogOptions = {}) => {
      write("log", value, options);
    },

    table: (value: unknown, options: BlogOptions = {}) => {
      const resolved = resolveLogOptions("log", namespace, localConfig, options);

      if (!resolved.enabled) {
        return;
      }

      write("log", "Table", options);
      console.table(value);
    },

    warn: (value: unknown, options: BlogOptions = {}) => {
      write("warn", value, options);
    },
  };
};

const blog = create();

const mergeMethods = (
  current: Partial<Record<LogLevel, LogStyleConfig>> | undefined,
  next: Partial<Record<LogLevel, LogStyleConfig>> | undefined,
) => {
  if (next === undefined) {
    return current ?? {};
  }

  const merged = { ...(current ?? {}) };

  for (const [method, methodConfig] of Object.entries(next)) {
    const level = method as LogLevel;
    merged[level] = {
      ...(merged[level] ?? {}),
      ...methodConfig,
    };
  }

  return merged;
};

const mergeIntoNamespaceConfig = (
  target: NamespaceConfig,
  options: NamespaceConfig,
) => {
  const { methods, ...styleOptions } = options;

  Object.assign(target, styleOptions);
  target.methods = mergeMethods(target.methods, methods);
};

const mergeIntoConfig = (target: InternalBlogConfig, options: BlogConfig) => {
  const { methods, namespaces, ...styleOptions } = options;

  Object.assign(target, styleOptions);
  target.methods = mergeMethods(target.methods, methods);

  if (options.color !== undefined && options.labelColor === undefined) {
    target.labelColor = options.color;
  }

  if (namespaces === undefined) {
    return;
  }

  for (const [namespace, namespaceConfig] of Object.entries(namespaces)) {
    const current = target.namespaces[namespace] ?? {};
    mergeIntoNamespaceConfig(current, namespaceConfig);
    target.namespaces[namespace] = current;
  }
};

const resolveLogOptions = (
  method: LogLevel,
  namespace: string | undefined,
  localConfig: NamespaceConfig,
  options: BlogOptions,
): ResolvedLogOptions => {
  const namespaceConfig =
    namespace === undefined ? {} : (config.namespaces[namespace] ?? {});
  const globalMethodConfig = config.methods[method] ?? {};
  const namespaceMethodConfig = namespaceConfig.methods?.[method] ?? {};
  const localMethodConfig = localConfig.methods?.[method] ?? {};
  const sources = [
    options,
    localMethodConfig,
    localConfig,
    namespaceMethodConfig,
    namespaceConfig,
    globalMethodConfig,
    config,
  ];

  const enabled = coalesce(sources.map((source) => source.enabled), true);
  const level = coalesce(
    [
      localMethodConfig.level,
      localConfig.level,
      namespaceMethodConfig.level,
      namespaceConfig.level,
      globalMethodConfig.level,
      config.level,
    ],
    "debug" satisfies LogLevelFilter,
  );

  if (!enabled || !shouldLog(method, level)) {
    return createDisabledOptions();
  }

  const label = coalesce(
    [
      options.label,
      localMethodConfig.label,
      localConfig.label,
      namespaceMethodConfig.label,
      namespaceConfig.label,
      globalMethodConfig.label,
      namespace,
      config.label,
    ],
    "blog",
  );
  const labelColor = coalesce(
    [
      options.labelColor,
      localMethodConfig.labelColor,
      localMethodConfig.color,
      localConfig.labelColor,
      localConfig.color,
      namespaceMethodConfig.labelColor,
      namespaceMethodConfig.color,
      namespaceConfig.labelColor,
      namespaceConfig.color,
      globalMethodConfig.labelColor,
      globalMethodConfig.color,
      config.labelColor,
      config.color,
      getHashColor(label),
    ],
    getHashColor(label),
  );
  const labelTextColor = coalesce(
    sources.map((source) => source.labelTextColor),
    getReadableTextColor(labelColor),
  );
  const messageColor = coalesce(
    [
      options.textColor,
      options.color,
      localMethodConfig.textColor,
      localConfig.textColor,
      namespaceMethodConfig.textColor,
      namespaceConfig.textColor,
      globalMethodConfig.textColor,
      config.textColor,
    ],
    "",
  );
  const box = coalesce(sources.map((source) => source.box), false);
  const plain = coalesce(sources.map((source) => source.plain), false);
  const labelFormat = plain
    ? "plain"
    : coalesce(sources.map((source) => source.labelFormat), "badge");
  const timestamp = coalesce(sources.map((source) => source.timestamp), false);
  const once = coalesce(sources.map((source) => source.once), false);
  const labelStyle =
    labelFormat === "plain"
      ? `color:${labelColor};font-weight:700;`
      : getLabelStyle(labelColor, labelTextColor);
  const labelText = labelFormat === "plain" ? label : `[${label}]`;

  return {
    enabled: true,
    label,
    labelColor,
    labelStyle,
    labelText,
    labelTextColor,
    messageColor,
    messageStyle: getMessageStyle(messageColor, box),
    once,
    prefix: `${getAnsiLabel(labelText, labelColor, labelTextColor, labelFormat)} `,
    prefixTemplate: `%c${labelText}%c  `,
    timestampText: timestamp ? formatTimestamp() : "",
  };
};

const createDisabledOptions = (): ResolvedLogOptions => ({
  enabled: false,
  label: "",
  labelColor: "",
  labelStyle: "",
  labelText: "",
  labelTextColor: "",
  messageColor: "",
  messageStyle: "",
  once: false,
  prefix: "",
  prefixTemplate: "",
  timestampText: "",
});

const coalesce = <T>(values: Array<T | undefined>, fallback: T) => {
  for (const value of values) {
    if (value !== undefined) {
      return value;
    }
  }

  return fallback;
};

const shouldSkipOnce = (
  resolved: ResolvedLogOptions,
  value: unknown,
  options: BlogOptions,
) => {
  const once = options.once ?? resolved.once;

  if (!once) {
    return false;
  }

  const key = getOnceKey(resolved.label, value);

  if (onceKeys.has(key)) {
    return true;
  }

  onceKeys.add(key);
  return false;
};

const writeValue = (
  method: LogLevel,
  resolved: ResolvedLogOptions,
  value: unknown,
) => {
  const consoleMethod = getConsoleMethod(method);

  if (!supportsConsoleCss()) {
    console[consoleMethod](
      `${resolved.prefix}${getAnsiMessage(formatNodeValue(value), resolved.messageColor)}`,
      ...getNodeExtraArgs(resolved),
    );
    return;
  }

  const valueFormat = typeof value === "string" ? "%s" : "%o";
  const { args, template } = getTimestampParts(resolved);

  console[consoleMethod](
    `${resolved.prefixTemplate}%c${valueFormat}${template}`,
    resolved.labelStyle,
    "",
    resolved.messageStyle,
    value,
    ...args,
  );
};

const writeMessageWithExtras = (
  method: LogLevel,
  resolved: ResolvedLogOptions,
  message: string,
  extraMessages: string[],
  extraStyles: string[],
) => {
  const consoleMethod = getConsoleMethod(method);

  if (!supportsConsoleCss()) {
    console[consoleMethod](
      resolved.prefix,
      getAnsiMessage(message, resolved.messageColor),
      ...extraMessages,
      ...getNodeExtraArgs(resolved),
    );
    return;
  }

  const extraTemplate = extraMessages.map(() => "%c  %c%s").join("");
  const extraArgs = extraMessages.flatMap((extraMessage, index) => [
    "",
    extraStyles[index] ?? "",
    extraMessage,
  ]);
  const { args: timestampArgs, template: timestampTemplate } =
    getTimestampParts(resolved);

  console[consoleMethod](
    `${resolved.prefixTemplate}%c${message}${extraTemplate}${timestampTemplate}`,
    resolved.labelStyle,
    "",
    resolved.messageStyle,
    ...extraArgs,
    ...timestampArgs,
  );
};

const openGroup = (resolved: ResolvedLogOptions, message: string) => {
  if (!supportsConsoleCss()) {
    console.group(`${resolved.prefix}${message}`);
    return;
  }

  console.group(
    `${resolved.prefixTemplate}%c%s`,
    resolved.labelStyle,
    "",
    resolved.messageStyle,
    message,
  );
};

const getTimestampParts = (resolved: ResolvedLogOptions) => {
  if (resolved.timestampText === "") {
    return { args: [], template: "" };
  }

  return {
    args: ["", timestampStyle, resolved.timestampText],
    template: "%c  %c%s",
  };
};

const getNodeExtraArgs = (resolved: ResolvedLogOptions) =>
  resolved.timestampText === ""
    ? []
    : [getAnsiTimestamp(resolved.timestampText)];

const getMessageStyle = (messageColor: string, box: boolean) =>
  [
    messageColor === "" ? "" : `color:${messageColor};`,
    box
      ? "border:1px solid currentColor;padding:0 4px;border-radius:3px;"
      : "",
  ].join("");

const getAnsiLabel = (
  labelText: string,
  labelColor: string,
  labelTextColor: string,
  labelFormat: LabelFormat,
) => {
  if (labelFormat === "plain") {
    return applyAnsi(labelText, {
      bold: true,
      color: labelColor,
    });
  }

  return applyAnsi(labelText, {
    backgroundColor: labelColor,
    bold: true,
    color: labelTextColor,
  });
};

const getAnsiMessage = (message: string, messageColor: string) => {
  if (messageColor === "") {
    return message;
  }

  return applyAnsi(message, { color: messageColor });
};

const formatNodeValue = (value: unknown) => {
  if (typeof value === "string") {
    return value;
  }

  if (value instanceof Error) {
    return value.stack ?? value.message;
  }

  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
};

const getAnsiTimestamp = (timestamp: string) =>
  applyAnsi(timestamp, {
    backgroundColor: "#f8fafc",
    bold: true,
    color: "#475569",
  });

const applyAnsi = (
  value: string,
  options: {
    backgroundColor?: string;
    bold?: boolean;
    color?: string;
  },
) => {
  const codes = [
    options.bold === true ? "1" : undefined,
    options.color === undefined ? undefined : getAnsiColor(options.color, "fg"),
    options.backgroundColor === undefined
      ? undefined
      : getAnsiColor(options.backgroundColor, "bg"),
  ].filter((code): code is string => code !== undefined);

  if (codes.length === 0) {
    return value;
  }

  return `\x1b[${codes.join(";")}m${value}${ansiReset}`;
};

const getAnsiColor = (color: string, mode: "bg" | "fg") => {
  const rgb = parseColor(color);

  if (rgb === undefined) {
    return undefined;
  }

  const prefix = mode === "fg" ? 38 : 48;

  return `${prefix};2;${rgb.r};${rgb.g};${rgb.b}`;
};

const parseHexColor = (color: string): Rgb | undefined => {
  const value = color.trim().replace("#", "");

  if (value.length === 3) {
    const [r, g, b] = value.split("").map((hex) => parseInt(hex + hex, 16));

    if (
      r === undefined ||
      g === undefined ||
      b === undefined ||
      [r, g, b].some((value) => Number.isNaN(value))
    ) {
      return undefined;
    }

    return { r, g, b };
  }

  if (value.length !== 6) {
    return undefined;
  }

  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);

  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
    return undefined;
  }

  return { r, g, b };
};

const parseRgbColor = (color: string): Rgb | undefined => {
  const match = color
    .trim()
    .match(/^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/i);

  if (match === null) {
    return undefined;
  }

  const [, r, g, b] = match.map(Number);

  if (
    r === undefined ||
    g === undefined ||
    b === undefined ||
    [r, g, b].some((value) => Number.isNaN(value) || value < 0 || value > 255)
  ) {
    return undefined;
  }

  return { r, g, b };
};

const parseColor = (color: string): Rgb | undefined => {
  if (color.trim().startsWith("#")) {
    return parseHexColor(color);
  }

  return parseRgbColor(color);
};

const getReadableTextColor = (backgroundColor: string) => {
  const rgb = parseColor(backgroundColor);

  if (rgb === undefined) {
    return "#000000";
  }

  const r = rgb.r / 255;
  const g = rgb.g / 255;
  const b = rgb.b / 255;
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;

  return luminance >= 0.3 ? "#000000" : "#ffffff";
};

const getHash = (value: string) => {
  let hash = 0;

  for (let index = 0; index < value.length; index += 1) {
    hash = (hash << 5) - hash + value.charCodeAt(index);
    hash |= 0;
  }

  return Math.abs(hash);
};

const hslToHex = (hue: number, saturation: number, lightness: number) => {
  const s = saturation / 100;
  const l = lightness / 100;
  const k = (n: number) => (n + hue / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) =>
    l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const toHex = (value: number) =>
    Math.round(255 * value)
      .toString(16)
      .padStart(2, "0");

  return `#${toHex(f(0))}${toHex(f(8))}${toHex(f(4))}`;
};

const getHashColor = (value: string) => {
  const hue = getHash(value) % 360;

  return hslToHex(hue, 72, 48);
};

const getLabelStyle = (labelColor: string, labelTextColor: string) =>
  `background:${labelColor};color:${labelTextColor};padding:2px 8px;border-radius:4px;font-weight:700;`;

const supportsConsoleCss = () =>
  typeof window !== "undefined" &&
  typeof window.document !== "undefined" &&
  typeof navigator !== "undefined";

const getNow = () =>
  typeof performance === "undefined" ? Date.now() : performance.now();

const formatDuration = (duration: number) =>
  duration < 1000 ? `${duration.toFixed(1)}ms` : `${(duration / 1000).toFixed(2)}s`;

const formatTimestamp = () => {
  const date = new Date();
  const hours = date.getHours().toString().padStart(2, "0");
  const minutes = date.getMinutes().toString().padStart(2, "0");
  const seconds = date.getSeconds().toString().padStart(2, "0");

  return `${hours}:${minutes}:${seconds}`;
};

const shouldLog = (method: LogLevel, level: LogLevelFilter) =>
  level !== "silent" && levelPriority[method] >= levelPriority[level];

const getConsoleMethod = (method: LogLevel) =>
  method === "debug" ? "log" : method;

const isPromiseLike = <T>(value: T | Promise<T>): value is Promise<T> =>
  typeof value === "object" &&
  value !== null &&
  "then" in value &&
  typeof value.then === "function";

const getOnceKey = (label: string, value: unknown) => {
  if (typeof value === "string") {
    return `${label}:${value}`;
  }

  try {
    return `${label}:${JSON.stringify(value)}`;
  } catch {
    return `${label}:${String(value)}`;
  }
};

export { blog, configure, create, defineConfig };
export type {
  Blog,
  BlogConfig,
  BlogGroupCallback,
  BlogGroupOptions,
  BlogLogMethod,
  BlogOptions,
  BlogStyleOptions,
  LabelFormat,
  LogLevel,
  LogLevelFilter,
  LogStyleConfig,
  NamespaceConfig,
};
