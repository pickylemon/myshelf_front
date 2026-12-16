import { Link } from 'react-router';
import styles from '../text-page.module.css';

export function AboutPage() {
  return (
    <section className={styles.page} aria-labelledby="about-title">
      <p className={styles.eyebrow}>ABOUT MYSHELF</p>
      <h1 id="about-title">나를 닮은 책과 기록.</h1>
      <p>책장을 보면 그 사람의 취향이 보입니다.</p>
      <p>MyShelf는 읽고 싶은 책과 마음에 남은 이야기를 간직하는 개인 서재를 지향합니다.</p>
      <p>얼마나 많이 읽었는지보다, 어떤 이야기가 나에게 남았는지를 소중하게 생각합니다.</p>
      <Link to="/">홈으로 돌아가기 <span aria-hidden="true">↗</span></Link>
    </section>
  );
}
