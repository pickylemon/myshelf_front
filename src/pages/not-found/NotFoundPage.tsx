import { Link } from 'react-router';
import styles from '../text-page.module.css';

export function NotFoundPage() {
  return (
    <section className={styles.page} aria-labelledby="not-found-title">
      <p className={styles.eyebrow}>404 / PAGE NOT FOUND</p>
      <h1 id="not-found-title">이 페이지는 찾을 수 없어요.</h1>
      <p>주소가 올바른지 확인하거나 홈으로 돌아가 주세요.</p>
      <Link to="/">홈으로 돌아가기 <span aria-hidden="true">↗</span></Link>
    </section>
  );
}
