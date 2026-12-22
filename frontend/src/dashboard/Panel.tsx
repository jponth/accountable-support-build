import { ChartColumn, Table } from "lucide-react";
import { type ReactNode, useId, useState } from "react";
import styles from "./Panel.module.css";

interface PanelProps {
  title: string;
  description: string;
  /** What each color stands for, when there's more than one. */
  legend?: { label: string; color: string }[];
  /** The same figures as the chart, to read exactly or with a screen reader. */
  table: { columns: string[]; rows: (string | number)[][] };
  look?: "light" | "dark";
  /** Takes the whole width of the page. */
  wide?: boolean;
  /** The chart. */
  children: ReactNode;
}

/** A chart with its title, which can be shown as a table instead. */
export function Panel({ title, description, legend, table, look = "light", wide, children }: PanelProps) {
  const [isTable, setIsTable] = useState(false);
  const titleId = useId();
  const Icon = isTable ? ChartColumn : Table;
  return (
    <section
      className={`${styles.panel} ${styles[look]} ${wide ? styles.wide : ""}`}
      aria-labelledby={titleId}
    >
      <header className={styles.header}>
        <div>
          <h2 id={titleId}>{title}</h2>
          <p className={styles.description}>{description}</p>
        </div>
        <button type="button" className={styles.toggle} onClick={() => setIsTable(!isTable)}>
          <Icon size={15} aria-hidden />
          {isTable ? "Show chart" : "Show table"}
        </button>
      </header>
      {isTable ? (
        <div className={styles.scroll} tabIndex={0} role="group" aria-labelledby={titleId}>
          <table className={styles.table}>
            <thead>
              <tr>
                {table.columns.map((column) => (
                  <th key={column} scope="col">
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map(([name, ...values]) => (
                <tr key={name}>
                  <th scope="row">{name}</th>
                  {values.map((value, index) => (
                    <td key={index}>{value}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <>
          {legend && (
            <ul className={styles.legend}>
              {legend.map(({ label, color }) => (
                <li key={label}>
                  <span className={styles.swatch} style={{ background: color }} />
                  {label}
                </li>
              ))}
            </ul>
          )}
          {children}
        </>
      )}
    </section>
  );
}
