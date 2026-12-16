import { Link } from 'react-router';
import styles from './HomePage.module.css';

export function HomePage() {
  return (
    <section className={styles.hero} aria-labelledby="home-title">
      <div className={styles.copy}>
        <p className={styles.eyebrow}>YOUR PERSONAL LIBRARY</p>
        <h1 id="home-title">책으로 채우는,<br />나만의 작은 세계.</h1>
        <p className={styles.description}>
          읽고 싶은 책, 오래 간직하고 싶은 이야기.<br />
          책과 기록으로 나의 취향을 쌓아가는 공간입니다.
        </p>
        <Link className={styles.introLink} to="/about">
          MyShelf 이야기 <span aria-hidden="true">↗</span>
        </Link>
      </div>
      <div className={styles.illustration} aria-hidden="true">
        <span className={styles.orbit} />
        <div className={styles.books}>
          <span className={styles.book}>STORIES</span>
          <span className={styles.book}>느린 오후</span>
          <span className={styles.book}>THE LITTLE THINGS</span>
          <span className={styles.book}>마음에 남은 것들</span>
          <span className={styles.book}>A ROOM OF ONE’S OWN</span>
        </div>
        <div className={styles.shelf} />
        <span className={styles.caption}>a place to keep what you love</span>
      </div>
    </section>
  );
}
