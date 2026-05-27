import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import VideoList from './components/VideoList';
import VideoStudy from './components/VideoStudy';
import AddVideo from './components/AddVideo';
import Dictation from './components/Dictation';
import Login from './components/Login';
import SavedWords from './components/SavedWords';
import Header from './components/Header';

function App() {
  return (
    <BrowserRouter>
      <Header />
      <Routes>
        <Route path="/login" element={<Login />} />
        
        {/* Đường dẫn gốc sẽ mở Trang Chủ */}
        <Route path="/" element={<VideoList />} />
        
        {/* Đường dẫn có /study/ cộng với mã ID sẽ mở Phòng Học */}
        <Route path="/study/:id" element={<VideoStudy />} />

        {/* Đường dẫn chép chính tả */}
        <Route path="/dictation/:id" element={<Dictation />} />
        
        {/* Đường dẫn tới trang thêm video */}
        <Route path="/add-video" element={<AddVideo />} />

        {/* Sổ tay từ vựng */}
        <Route path="/saved-words" element={<SavedWords />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;