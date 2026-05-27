import React, { useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';

const Login = () => {
    const [username, setUsername] = useState('');
    const [error, setError] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const navigate = useNavigate();

    const handleLogin = async (e) => {
        e.preventDefault();
        
        if (!username.trim()) {
            setError('Vui lòng nhập tên đăng nhập');
            return;
        }

        setIsLoading(true);
        setError('');

        try {
            const res = await axios.post('https://localhost:7139/api/users/login', { username });
            // res.data contains userId, username, email
            localStorage.setItem('user', JSON.stringify(res.data));
            
            // Navigate to home after successful login
            navigate('/');
        } catch (err) {
            console.error('Login error:', err);
            setError('Có lỗi xảy ra khi đăng nhập. Vui lòng thử lại.');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div style={{
            display: 'flex', 
            justifyContent: 'center', 
            alignItems: 'center', 
            height: '100vh', 
            background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
        }}>
            <div style={{
                background: 'white',
                padding: '40px',
                borderRadius: '12px',
                boxShadow: '0 10px 25px rgba(0,0,0,0.2)',
                width: '100%',
                maxWidth: '400px',
                textAlign: 'center'
            }}>
                <h2 style={{ marginBottom: '20px', color: '#333' }}>Đăng nhập / Đăng ký</h2>
                <p style={{ color: '#666', marginBottom: '30px', fontSize: '14px' }}>
                    Chỉ cần nhập Username của bạn. Nếu chưa có, hệ thống sẽ tự động tạo tài khoản mới.
                </p>

                <form onSubmit={handleLogin}>
                    <input 
                        type="text" 
                        placeholder="Nhập username của bạn..."
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        style={{
                            width: '100%',
                            padding: '12px 15px',
                            border: '1px solid #ddd',
                            borderRadius: '8px',
                            marginBottom: '15px',
                            fontSize: '16px',
                            boxSizing: 'border-box'
                        }}
                        required
                    />
                    
                    {error && <p style={{ color: '#dc3545', margin: '0 0 15px 0', fontSize: '14px' }}>{error}</p>}
                    
                    <button 
                        type="submit" 
                        disabled={isLoading}
                        style={{
                            width: '100%',
                            padding: '12px',
                            backgroundColor: '#4CAF50',
                            color: 'white',
                            border: 'none',
                            borderRadius: '8px',
                            fontSize: '16px',
                            fontWeight: 'bold',
                            cursor: isLoading ? 'not-allowed' : 'pointer',
                            transition: 'background 0.3s'
                        }}
                    >
                        {isLoading ? 'Đang xử lý...' : 'Đăng nhập vào Ứng dụng'}
                    </button>
                </form>
            </div>
        </div>
    );
};

export default Login;
