import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';

const Header = () => {
    const navigate = useNavigate();
    const location = useLocation();
    
    // Đừng hiển thị Header ở trang login
    if (location.pathname === '/login') return null;

    const userString = localStorage.getItem('user');
    const user = userString ? JSON.parse(userString) : null;

    const handleLogout = () => {
        localStorage.removeItem('user');
        navigate('/login');
    };

    return (
        <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '15px 20px',
            backgroundColor: '#fff',
            boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
            marginBottom: '20px'
        }}>
            <h1 style={{ margin: 0, fontSize: '24px', color: '#667eea', cursor: 'pointer' }} onClick={() => navigate('/')}>
                Language App
            </h1>
            
            <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                {user ? (
                    <>
                        <span style={{ fontWeight: 'bold', color: '#333' }}>👤 {user.username}</span>
                        <button 
                            onClick={() => navigate('/saved-words')}
                            style={{ padding: '8px 12px', backgroundColor: '#28a745', color: 'white', border: 'none', borderRadius: '5px', cursor: 'pointer' }}
                        >
                            📖 Sổ tay từ vựng
                        </button>
                        <button 
                            onClick={handleLogout}
                            style={{ padding: '8px 12px', backgroundColor: '#dc3545', color: 'white', border: 'none', borderRadius: '5px', cursor: 'pointer' }}
                        >
                            Đăng xuất
                        </button>
                    </>
                ) : (
                    <button 
                        onClick={() => navigate('/login')}
                        style={{ padding: '8px 12px', backgroundColor: '#007bff', color: 'white', border: 'none', borderRadius: '5px', cursor: 'pointer' }}
                    >
                        Đăng nhập
                    </button>
                )}
            </div>
        </div>
    );
};

export default Header;
