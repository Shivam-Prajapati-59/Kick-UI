import styles from "./comets.module.css";

/** Dark theme only: a comet falls behind the hero about every two seconds. */
export function Comets() {
  return (
    <div className={styles.sky} aria-hidden="true">
      <i className={styles.comet} />
      <i className={styles.comet} />
      <i className={styles.comet} />
      <i className={styles.comet} />
      <i className={styles.comet} />
    </div>
  );
}
