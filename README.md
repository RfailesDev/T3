# Collaborative Interactive Whiteboard (SPA)

Это одностраничное приложение для совместной работы на интерактивной доске, разработанное на **Vue 3** (Composition API) с использованием графической библиотеки **Konva.js**.

## 🚀 Быстрый запуск

Приложение использует нативные ES-модули и CDN, поэтому оно **не требует сборки (npm install / npm build)**. Однако, из-за политики CORS, его нужно запускать через локальный веб-сервер.

### Способ 1: Python (самый быстрый)
Откройте терминал в папке проекта и выполните:
```bash
python -m http.server 8000
```
Затем откройте: `http://localhost:8000`

### Способ 2: Node.js (serve)
```bash
npx serve .
```

---

## 🛠 Архитектура проекта

Приложение разделено на слои согласно принципам чистого кода:

1.  **/css/style.css**: Все стили приложения (никаких инлайн-стилей).
2.  **/js/config.js**: Центральный конфиг (Base URL, настройки холста).
3.  **/js/api.js**: Слой взаимодействия с REST API. Сейчас там Mock-данные.
4.  **/js/socket.js**: Модуль для работы с WebSocket.
5.  **/js/store.js**: Глобальное состояние (Pinia). Управляет данными пользователя и состоянием доски.
6.  **/js/views/**: Компоненты страниц (Login, Dashboard, Board).
7.  **/js/main.js**: Точка входа, инициализация Vue и Роутера.

---

## 🔄 Как заменить Mock API на реальное

### 1. Подготовка конфига
В файле `js/config.js` замените URL на предоставленные в медиафайлах:
```javascript
export const CONFIG = {
    API_BASE_URL: 'https://real-api-server.com/api',
    SOCKET_URL: 'wss://real-socket-server.com',
    CLIENT_ID: 'ВАШ_ЛОГИН' // ClientId из задания
};
```

### 2. Замена методов в `js/api.js`
Вместо имитации задержки `await delay()` и работы с `localStorage`, используйте `fetch` или `axios`.
Пример замены метода:

**Было (Mock):**
```javascript
async login(email, password) {
    await delay();
    // логика поиска в localStorage
}
```

**Стало (Real API):**
```javascript
async login(email, password) {
    const response = await fetch(`${CONFIG.API_BASE_URL}/login`, {
        method: 'POST',
        headers: { 
            'Content-Type': 'application/json',
            'ClientId': CONFIG.CLIENT_ID 
        },
        body: JSON.stringify({ email, password })
    });
    if (!response.ok) throw new Error('Auth failed');
    return await response.json();
}
```

### 3. Подключение реального WebSocket в `js/socket.js`
Замените содержимое класса `SocketService`. 
В методе `connect` создайте `new WebSocket(url)`, а в методе `emit` используйте `this.ws.send(JSON.stringify(payload))`.

---

## 🎨 Особенности реализации холста

- **Размер**: Строго 1600x900 (задано в `config.js`).
- **Трансформация**: При использовании `Transformer` в Konva, масштаб объекта "запекается" в его физические размеры (width, height, fontSize) через функцию `normalizeNode` в файле `Board.js`. Это предотвращает баги с искажением координат.
- **Фокус (Locking)**: Когда вы нажимаете на объект, отправляется событие `LOCK_OBJECT`. Другие пользователи не смогут редактировать его, пока вы не снимете фокус (клик в пустое место).
- **Синхронизация**: Любое изменение (DragEnd, TransformEnd, изменение цвета) сразу летит в сокет и сохраняется в БД.

---

## 📝 Требования из ТЗ (выполнено)

- [x] Авторизация и регистрация (Валидация: латиница в имени, спецсимволы в пароле).
- [x] Создание досок и список публичных досок.
- [x] Система лайков и фильтрация.
- [x] Публичные ссылки по хэшу (`/board/hash`).
- [x] Редактор: Прямоугольник, Круг, Текст.
- [x] Совместное редактирование в реальном времени.
- [x] Ограничение объектов границами 1600x900.