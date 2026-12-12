<script setup>
/* Один пост в списке. Данные приходят через props,
   а о нажатии «Удалить» компонент сообщает родителю событием */
defineProps({
  post: { type: Object, required: true },
});

defineEmits(["delete"]);
</script>

<template>
  <li>
    <article>
      <h3>{{ post.title }}</h3>
      <p>{{ post.body }}</p>
      <button @click="$emit('delete', post)">Удалить</button>
    </article>
  </li>
</template>

<style scoped>
li {
  background: #fff;
  border: 1px solid #ddd;
  border-radius: 8px;
  padding: 12px;
  margin-bottom: 10px;
}

h3 {
  margin: 0 0 6px;
  font-size: 16px;
}

p {
  margin: 0 0 10px;
  font-size: 14px;
  color: #555;
}

button {
  background: #d9534f;
  padding: 6px 10px;
  font-size: 13px;
}

button:hover {
  background: #b53c38;
}
</style>
