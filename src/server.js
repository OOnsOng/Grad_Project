const express = require('express');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const cors = require('cors');
const multer = require('multer');
require('dotenv').config();

const app = express();
const port = 3000;

// API 키 설정 (환경 변수 사용 권장)
const API_KEY = process.env.GEMINI_API_KEY;
const genAI = new GoogleGenerativeAI(API_KEY);

// Middleware
app.use(
  cors({
    origin: ['http://localhost:3000', 'http://127.0.0.1:3000'],
    credentials: true,
  })
);
app.use(express.json());
app.use(express.static('public')); // public 폴더에서 HTML/CSS/JS 파일 제공

// Multer 설정 (파일 업로드 처리)
const upload = multer({ storage: multer.memoryStorage() });

function fileToGenerativePart(file) {
  return {
    inlineData: {
      data: file.buffer.toString('base64'),
      mimeType: file.mimetype,
    },
  };
}

// GET /chat 요청이 오면 안내 메시지 반환 (405)
app.get('/chat', (req, res) => {
  res.status(405).json({ error: 'Use POST method for /chat' });
});

app.options('/chat', cors()); // OPTIONS 허용

app.post(
  '/chat',
  (req, res, next) => {
    // multipart/form-data면 multer로 파일 파싱
    if (
      req.headers['content-type'] &&
      req.headers['content-type'].includes('multipart/form-data')
    ) {
      upload.single('image')(req, res, next);
    } else {
      next();
    }
  },
  async (req, res) => {
    // 실시간 스트림 응답 헤더
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    try {
      const message =
        req.body.message || (req.body && JSON.parse(req.body).message);
      if (!message) {
        res.write(`data: [ERROR] Message is required.\n\n`);
        return res.end();
      }
      const model = genAI.getGenerativeModel({ model: 'gemini-pro-vision' });

      const parts = [{ text: message }];
      if (req.file) {
        parts.push(fileToGenerativePart(req.file));
      }

      // Gemini API가 스트림을 지원한다면 아래처럼 사용
      const stream = await model.generateContentStream(parts);
      for await (const chunk of stream) {
        res.write(`data: ${chunk.text()}\n\n`);
      }
      res.end();
    } catch (error) {
      res.write(`data: [ERROR] ${error.message}\n\n`);
      res.end();
    }
  }
);

// 예시: POST 요청을 처리하는 코드가 필요
app.post('/api/some-endpoint', (req, res) => {
  // ...처리...
});

app.listen(port, () => {
  console.log(`Server is running at http://localhost:${port}`);
});
