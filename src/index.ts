type LogLevel = "debug" | "error" | "info" | "log" | "warn";

type LogStyleConfig = {
  box?: boolean;
  color?: string;
  enabled?: boolean;
  label?: string;
  labelColor?: string;
  labelTextColor?: string;
  textColor?: string;
};

type BlogOptions = {
  box?: boolean;
  color?: string;
  enabled?: boolean;
  label?: string;
  labelColor?: string;
  labelTextColor?: string;
};

type BlogGroupOptions = BlogOptions & {
  time?: boolean;
};

type BlogGroupCallback<T> = () => T | Promise<T>;

type BlogLogMethod = (value: unknown, options?: BlogOptions) => void;

type NamespaceConfig = {
  box?: boolean;
  color?: string;
  enabled?: boolean;
  label?: string;
  labelColor?: string;
  labelTextColor?: string;
  methods?: Partial<Record<LogLevel, LogStyleConfig>>;
  textColor?: string;
};

type BlogConfig = {
  box?: boolean;
  color?: string;
  enabled?: boolean;
  label?: string;
  labelColor?: string;
  labelTextColor?: string;
  methods?: Partial<Record<LogLevel, LogStyleConfig>>;
  namespaces?: Record<string, NamespaceConfig>;
  textColor?: string;
};

type InternalBlogConfig = {
  box: boolean;
  color?: string;
  enabled: boolean;
  label: string;
  labelColor?: string;
  labelTextColor?: string;
  methods: Partial<Record<LogLevel, LogStyleConfig>>;
  namespaces: Record<string, NamespaceConfig>;
  textColor: string;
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
  warn: BlogLogMethod;
};

type Rgb = {
  r: number;
  g: number;
  b: number;
};

const config: InternalBlogConfig = {
  box: false,
  enabled: true,
  label: "blog",
  methods: {},
  namespaces: {},
  textColor: "",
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

  if (value.length === 6) {
    const r = parseInt(value.slice(0, 2), 16);
    const g = parseInt(value.slice(2, 4), 16);
    const b = parseInt(value.slice(4, 6), 16);

    if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
      return undefined;
    }

    return { r, g, b };
  }

  return undefined;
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

const timeStyle =
  "background:#eef2ff;color:#4338ca;border:1px solid #c7d2fe;padding:0 3px;border-radius:4px;font-weight:700;";

const getNow = () =>
  typeof performance === "undefined" ? Date.now() : performance.now();

const formatDuration = (duration: number) =>
  duration < 1000 ? `${duration.toFixed(1)}ms` : `${(duration / 1000).toFixed(2)}s`;

const isPromiseLike = <T>(value: T | Promise<T>): value is Promise<T> =>
  typeof value === "object" &&
  value !== null &&
  "then" in value &&
  typeof value.then === "function";

const defineConfig = (options: BlogConfig) => options;

const mergeMethodConfig = (
  current: Partial<Record<LogLevel, LogStyleConfig>> | undefined,
  next: Partial<Record<LogLevel, LogStyleConfig>> | undefined,
) => {
  if (next === undefined) {
    return current ?? {};
  }

  return {
    ...current,
    ...Object.fromEntries(
      Object.entries(next).map(([method, methodConfig]) => [
        method,
        {
          ...(current?.[method as LogLevel] ?? {}),
          ...methodConfig,
        },
      ]),
    ),
  };
};

const configure = (options: BlogConfig) => {
  const { methods, namespaces, ...baseOptions } = options;

  Object.assign(config, baseOptions);
  config.methods = mergeMethodConfig(config.methods, methods);

  if (options.color !== undefined && options.labelColor === undefined) {
    config.labelColor = options.color;
  }

  if (namespaces !== undefined) {
    for (const [namespace, namespaceConfig] of Object.entries(namespaces)) {
      config.namespaces[namespace] = {
        ...config.namespaces[namespace],
        ...namespaceConfig,
        methods: mergeMethodConfig(
          config.namespaces[namespace]?.methods,
          namespaceConfig.methods,
        ),
      };
    }
  }
};

const create = (
  namespaceOrOptions?: string | NamespaceConfig,
  options: NamespaceConfig = {},
): Blog => {
  const namespace =
    typeof namespaceOrOptions === "string" ? namespaceOrOptions : undefined;
  const localConfig =
    typeof namespaceOrOptions === "string" ? options : (namespaceOrOptions ?? {});

  return {
    config: (options: NamespaceConfig) => {
      const { methods, ...baseOptions } = options;

      Object.assign(localConfig, baseOptions);
      localConfig.methods = mergeMethodConfig(localConfig.methods, methods);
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
      const resolved = resolve("log", options);

      if (!resolved.enabled) {
        return callback();
      }

      const startedAt = getNow();

      console.group(
        `%c[${resolved.label}]%c  %c${message}`,
        resolved.labelStyle,
        "",
        resolved.messageStyle,
      );

      const end = () => {
        if (options.time === true) {
          writeWithExtraStyles(
            "log",
            `End ${message}`,
            [formatDuration(getNow() - startedAt)],
            [timeStyle],
            {
              ...options,
              label: resolved.label,
            },
          );
        } else {
          write("log", `End ${message}`, { ...options, label: resolved.label });
        }

        console.groupEnd();
      };

      try {
        const result = callback();

        if (isPromiseLike(result)) {
          return result.finally(end);
        }

        end();
        return result;
      } catch (error) {
        end();
        throw error;
      }
    },

    log: (value: unknown, options: BlogOptions = {}) => {
      write("log", value, options);
    },

    warn: (value: unknown, options: BlogOptions = {}) => {
      write("warn", value, options);
    },
  };

  function write(method: LogLevel, value: unknown, options: BlogOptions = {}) {
      const resolved = resolve(method, options);

      if (!resolved.enabled) {
        return;
      }

      console[method](
          `%c[${resolved.label}]%c  %c%o`,
          resolved.labelStyle,
          "",
          resolved.messageStyle,
          value,
        );
    }

  function writeWithExtraStyles(
    method: LogLevel,
    message: string,
    extraMessages: string[],
    extraStyles: string[],
    options: BlogOptions = {},
  ) {
      const resolved = resolve(method, options);

      if (!resolved.enabled) {
        return;
      }

      const extraTemplate = extraMessages.map(() => "%c  %c%s").join("");

      console[method](
        `%c[${resolved.label}]%c  %c${message}${extraTemplate}`,
        resolved.labelStyle,
        "",
        resolved.messageStyle,
        ...extraMessages.flatMap((extraMessage, index) => [
          "",
          extraStyles[index] ?? "",
          extraMessage,
        ]),
      );
    }

  function resolve(method: LogLevel, options: BlogOptions = {}) {
      const namespaceConfig =
        namespace === undefined ? {} : (config.namespaces[namespace] ?? {});
      const globalMethodConfig = config.methods[method] ?? {};
      const namespaceMethodConfig = namespaceConfig.methods?.[method] ?? {};
      const localMethodConfig = localConfig.methods?.[method] ?? {};
      const enabled =
        options.enabled ??
        localMethodConfig.enabled ??
        localConfig.enabled ??
        namespaceMethodConfig.enabled ??
        namespaceConfig.enabled ??
        globalMethodConfig.enabled ??
        config.enabled;

      if (!enabled) {
        return {
          enabled: false,
          label: "",
          labelStyle: "",
          messageStyle: "",
        };
      }

      const label =
        options.label ??
        localMethodConfig.label ??
        localConfig.label ??
        namespaceMethodConfig.label ??
        namespaceConfig.label ??
        globalMethodConfig.label ??
        namespace ??
        config.label;
      const labelColor =
        options.labelColor ??
        localMethodConfig.labelColor ??
        localMethodConfig.color ??
        localConfig.labelColor ??
        localConfig.color ??
        namespaceMethodConfig.labelColor ??
        namespaceMethodConfig.color ??
        namespaceConfig.labelColor ??
        namespaceConfig.color ??
        globalMethodConfig.labelColor ??
        globalMethodConfig.color ??
        config.labelColor ??
        config.color ??
        getHashColor(label);
      const labelTextColor =
        options.labelTextColor ??
        localMethodConfig.labelTextColor ??
        localConfig.labelTextColor ??
        namespaceMethodConfig.labelTextColor ??
        namespaceConfig.labelTextColor ??
        globalMethodConfig.labelTextColor ??
        config.labelTextColor ??
        getReadableTextColor(labelColor);
      const messageColor =
        options.color ??
        localMethodConfig.textColor ??
        localConfig.textColor ??
        namespaceMethodConfig.textColor ??
        namespaceConfig.textColor ??
        globalMethodConfig.textColor ??
        config.textColor;
      const box =
        options.box ??
        localMethodConfig.box ??
        localConfig.box ??
        namespaceMethodConfig.box ??
        namespaceConfig.box ??
        globalMethodConfig.box ??
        config.box;
      const messageStyle = [
        messageColor === "" ? "" : `color:${messageColor};`,
        box
          ? "border:1px solid currentColor;padding:0 4px;border-radius:3px;"
          : "",
      ].join("");
      const labelStyle = getLabelStyle(labelColor, labelTextColor);

      return {
        enabled: true,
        label,
        labelStyle,
        messageStyle,
      };
    }
};

const blog = create();

export { blog, configure, create, defineConfig };
export type {
  Blog,
  BlogConfig,
  BlogGroupCallback,
  BlogGroupOptions,
  BlogLogMethod,
  BlogOptions,
  LogLevel,
  LogStyleConfig,
  NamespaceConfig,
};
