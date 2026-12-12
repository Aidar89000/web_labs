import { useEffect, useState } from "react";
import axios from "axios";

const API = "https://jsonplaceholder.typicode.com";

function App() {
  const [posts, setPosts] = useState([]); // список постов
  const [status, setStatus] = useState("Загрузка..."); // строка состояния
  const [title, setTitle] = useState(""); // поле «Заголовок»
  const [body, setBody] = useState(""); // поле «Текст»

  // GET: загружаем посты один раз, когда страница открылась
  useEffect(() => {
    async function loadPosts() {
      try {
        const response = await axios.get(API + "/posts?_limit=10");
        setPosts(response.data);
        setStatus("Загружено постов: " + response.data.length);
      } catch (error) {
        setStatus("Ошибка: " + error.message);
      }
    }

    loadPosts();
  }, []);

  // POST: добавляем пост из формы
  async function addPost(event) {
    event.preventDefault(); // не перезагружаем страницу
    setStatus("Отправка...");

    try {
      const response = await axios.post(API + "/posts", { title, body, userId: 1 });

      // сервер на любой POST отвечает id = 101, поэтому ставим свой id
      const newPost = { ...response.data, id: Date.now() };

      setPosts([...posts, newPost]);
      setTitle("");
      setBody("");
      setStatus("Пост добавлен");
    } catch (error) {
      setStatus("Ошибка: " + error.message);
    }
  }

  // DELETE: удаляем пост
  async function deletePost(id) {
    setStatus("Удаление...");

    try {
      await axios.delete(API + "/posts/" + id);
      setPosts(posts.filter((post) => post.id !== id));
      setStatus("Пост удалён");
    } catch (error) {
      setStatus("Ошибка: " + error.message);
    }
  }

  return (
    <div>
      <h1>Посты с JSONPlaceholder</h1>

      <form onSubmit={addPost}>
        <input
          type="text"
          placeholder="Заголовок"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          required
        />
        <input
          type="text"
          placeholder="Текст"
          value={body}
          onChange={(event) => setBody(event.target.value)}
          required
        />
        <button type="submit">Добавить</button>
      </form>

      <p id="status">{status}</p>

      <ul id="list">
        {posts.map((post) => (
          <li key={post.id}>
            <h3>{post.title}</h3>
            <p>{post.body}</p>
            <button onClick={() => deletePost(post.id)}>Удалить</button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default App;
