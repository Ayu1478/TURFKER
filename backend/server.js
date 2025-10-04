// server.js - Complete Express.js Backend
const express = require('express');
const mysql = require('mysql2');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const cors = require('cors');
const dotenv = require('dotenv');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// Database connection
const db = mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || 'Ay12893467@5',
    database: process.env.DB_NAME || 'turfkerdb'
});

db.connect((err) => {
    if (err) {
        console.error('Database connection failed:', err);
    } else {
        console.log('Connected to MySQL database');
    }
});

// JWT middleware
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ message: 'Access token required' });
    }

    jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key', (err, user) => {
        if (err) {
            return res.status(403).json({ message: 'Invalid token' });
        }
        req.user = user;
        next();
    });
};

// Routes

// User Registration
app.post('/api/auth/register', async (req, res) => {
    try {
        const { name, email, phone, password } = req.body;
        
        // Check if user already exists
        const checkUser = 'SELECT * FROM users WHERE email = ?';
        db.query(checkUser, [email], async (err, results) => {
            if (err) {
                return res.status(500).json({ message: 'Database error' });
            }
            
            if (results.length > 0) {
                return res.status(400).json({ message: 'User already exists' });
            }
            
            // Hash password
            const hashedPassword = await bcrypt.hash(password, 10);
            
            // Insert user
            const insertUser = 'INSERT INTO users (name, email, phone, password) VALUES (?, ?, ?, ?)';
            db.query(insertUser, [name, email, phone, hashedPassword], (err, result) => {
                if (err) {
                    return res.status(500).json({ message: 'Error creating user' });
                }
                res.status(201).json({ message: 'User registered successfully' });
            });
        });
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
});

// User Login
app.post('/api/auth/login', (req, res) => {
    try {
        const { email, password } = req.body;
        
        const query = 'SELECT * FROM users WHERE email = ?';
        db.query(query, [email], async (err, results) => {
            if (err) {
                return res.status(500).json({ message: 'Database error' });
            }
            
            if (results.length === 0) {
                return res.status(400).json({ message: 'Invalid credentials' });
            }
            
            const user = results[0];
            const validPassword = await bcrypt.compare(password, user.password);
            
            if (!validPassword) {
                return res.status(400).json({ message: 'Invalid credentials' });
            }
            
            const token = jwt.sign(
                { id: user.id, email: user.email, role: user.role },
                process.env.JWT_SECRET || 'your-secret-key',
                { expiresIn: '24h' }
            );
            
            res.json({
                token,
                user: {
                    id: user.id,
                    name: user.name,
                    email: user.email,
                    role: user.role
                }
            });
        });
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
});

// Get all turfs
app.get('/api/turfs', (req, res) => {
    const query = 'SELECT * FROM turfs WHERE is_active = TRUE ORDER BY sport_type, name';
    db.query(query, (err, results) => {
        if (err) {
            return res.status(500).json({ message: 'Database error' });
        }
        res.json(results);
    });
});

// Get turf by ID
app.get('/api/turfs/:id', (req, res) => {
    const { id } = req.params;
    const query = 'SELECT * FROM turfs WHERE id = ? AND is_active = TRUE';
    db.query(query, [id], (err, results) => {
        if (err) {
            return res.status(500).json({ message: 'Database error' });
        }
        if (results.length === 0) {
            return res.status(404).json({ message: 'Turf not found' });
        }
        res.json(results[0]);
    });
});

// Get turfs by location
app.get('/api/turfs/location/:location', (req, res) => {
    const { location } = req.params;
    const query = 'SELECT * FROM turfs WHERE location LIKE ? AND is_active = TRUE ORDER BY sport_type, name';
    const searchLocation = `%${location}%`;
    
    db.query(query, [searchLocation], (err, results) => {
        if (err) {
            return res.status(500).json({ message: 'Database error' });
        }
        res.json(results);
    });
});

// Get turfs by pincode
app.get('/api/turfs/pincode/:pincode', (req, res) => {
    const { pincode } = req.params;
    const query = 'SELECT * FROM turfs WHERE location LIKE ? AND is_active = TRUE ORDER BY sport_type, name';
    const searchPincode = `%${pincode}%`;
    
    db.query(query, [searchPincode], (err, results) => {
        if (err) {
            return res.status(500).json({ message: 'Database error' });
        }
        res.json(results);
    });
});

// Get turfs by sport type
app.get('/api/turfs/sport/:sport', (req, res) => {
    const { sport } = req.params;
    const query = 'SELECT * FROM turfs WHERE sport_type LIKE ? AND is_active = TRUE ORDER BY name';
    const searchSport = `%${sport}%`;
    
    db.query(query, [searchSport], (err, results) => {
        if (err) {
            return res.status(500).json({ message: 'Database error' });
        }
        res.json(results);
    });
});

// Search turfs with filters
app.get('/api/turfs/search', (req, res) => {
    const { location, sport, minPrice, maxPrice, pincode } = req.query;
    
    let query = 'SELECT * FROM turfs WHERE is_active = TRUE';
    let params = [];
    
    if (location) {
        query += ' AND location LIKE ?';
        params.push(`%${location}%`);
    }
    
    if (pincode) {
        query += ' AND location LIKE ?';
        params.push(`%${pincode}%`);
    }
    
    if (sport) {
        query += ' AND sport_type LIKE ?';
        params.push(`%${sport}%`);
    }
    
    if (minPrice) {
        query += ' AND price_per_hour >= ?';
        params.push(parseFloat(minPrice));
    }
    
    if (maxPrice) {
        query += ' AND price_per_hour <= ?';
        params.push(parseFloat(maxPrice));
    }
    
    query += ' ORDER BY price_per_hour ASC';
    
    db.query(query, params, (err, results) => {
        if (err) {
            return res.status(500).json({ message: 'Database error' });
        }
        res.json(results);
    });
});

// Get unique locations
app.get('/api/locations', (req, res) => {
    const query = 'SELECT DISTINCT location FROM turfs WHERE is_active = TRUE ORDER BY location';
    db.query(query, (err, results) => {
        if (err) {
            return res.status(500).json({ message: 'Database error' });
        }
        const locations = results.map(row => row.location);
        res.json(locations);
    });
});

// Get unique sports
app.get('/api/sports', (req, res) => {
    const query = 'SELECT DISTINCT sport_type FROM turfs WHERE is_active = TRUE ORDER BY sport_type';
    db.query(query, (err, results) => {
        if (err) {
            return res.status(500).json({ message: 'Database error' });
        }
        const sports = results.map(row => row.sport_type);
        res.json(sports);
    });
});

// Get time slots
app.get('/api/time-slots', (req, res) => {
    const query = 'SELECT * FROM time_slots ORDER BY start_time';
    db.query(query, (err, results) => {
        if (err) {
            return res.status(500).json({ message: 'Database error' });
        }
        res.json(results);
    });
});

// Get available slots for a turf on a specific date
app.get('/api/turfs/:id/available-slots/:date', (req, res) => {
    const { id, date } = req.params;
    const query = `
        SELECT ts.*, 
               CASE WHEN b.id IS NULL THEN TRUE ELSE FALSE END as available
        FROM time_slots ts
        LEFT JOIN bookings b ON ts.id = b.time_slot_id 
            AND b.turf_id = ? 
            AND b.booking_date = ? 
            AND b.status IN ('pending', 'confirmed', 'completed')
        ORDER BY ts.start_time
    `;
    db.query(query, [id, date], (err, results) => {
        if (err) {
            return res.status(500).json({ message: 'Database error' });
        }
        res.json(results);
    });
});

// Create booking
app.post('/api/bookings', authenticateToken, (req, res) => {
    const { turf_id, booking_date, time_slot_id, booking_notes } = req.body;
    const user_id = req.user.id;
    
    // First, get turf price
    const getTurf = 'SELECT price_per_hour FROM turfs WHERE id = ?';
    db.query(getTurf, [turf_id], (err, turfResults) => {
        if (err || turfResults.length === 0) {
            return res.status(500).json({ message: 'Error fetching turf details' });
        }
        
        const total_amount = turfResults[0].price_per_hour;
        
        // Check if slot is already booked
        const checkBooking = `
            SELECT * FROM bookings 
            WHERE turf_id = ? AND booking_date = ? AND time_slot_id = ? 
            AND status IN ('pending', 'confirmed', 'completed')
        `;
        
        db.query(checkBooking, [turf_id, booking_date, time_slot_id], (err, bookingResults) => {
            if (err) {
                return res.status(500).json({ message: 'Database error' });
            }
            
            if (bookingResults.length > 0) {
                return res.status(400).json({ message: 'Time slot already booked' });
            }
            
            // Create booking
            const insertBooking = `
                INSERT INTO bookings (user_id, turf_id, booking_date, time_slot_id, total_amount, booking_notes)
                VALUES (?, ?, ?, ?, ?, ?)
            `;
            
            db.query(insertBooking, [user_id, turf_id, booking_date, time_slot_id, total_amount, booking_notes], (err, result) => {
                if (err) {
                    return res.status(500).json({ message: 'Error creating booking' });
                }
                res.status(201).json({ 
                    message: 'Booking request submitted successfully! Admin will review and confirm.',
                    booking_id: result.insertId,
                    status: 'pending'
                });
            });
        });
    });
});

// Get user bookings
app.get('/api/my-bookings', authenticateToken, (req, res) => {
    const query = `
        SELECT b.*, t.name as turf_name, t.location, t.sport_type, ts.slot_name, ts.start_time, ts.end_time
        FROM bookings b
        JOIN turfs t ON b.turf_id = t.id
        JOIN time_slots ts ON b.time_slot_id = ts.id
        WHERE b.user_id = ?
        ORDER BY b.booking_date DESC, ts.start_time DESC
    `;
    
    db.query(query, [req.user.id], (err, results) => {
        if (err) {
            return res.status(500).json({ message: 'Database error' });
        }
        res.json(results);
    });
});

// Cancel booking (only if pending)
app.patch('/api/bookings/:id/cancel', authenticateToken, (req, res) => {
    const { id } = req.params;
    const query = `
        UPDATE bookings 
        SET status = 'cancelled' 
        WHERE id = ? AND user_id = ? AND status = 'pending'
    `;
    
    db.query(query, [id, req.user.id], (err, result) => {
        if (err) {
            return res.status(500).json({ message: 'Database error' });
        }
        
        if (result.affectedRows === 0) {
            return res.status(400).json({ message: 'Booking cannot be cancelled' });
        }
        
        res.json({ message: 'Booking cancelled successfully' });
    });
});

// ADMIN ROUTES

// Admin routes - Get all bookings with enhanced details
app.get('/api/admin/bookings', authenticateToken, (req, res) => {
    if (req.user.role !== 'admin') {
        return res.status(403).json({ message: 'Admin access required' });
    }
    
    const { status, date, sport } = req.query;
    
    let query = `
        SELECT b.*, u.name as user_name, u.email, u.phone,
               t.name as turf_name, t.location, t.sport_type, ts.slot_name, ts.start_time, ts.end_time,
               admin.name as approved_by_name
        FROM bookings b
        JOIN users u ON b.user_id = u.id
        JOIN turfs t ON b.turf_id = t.id
        JOIN time_slots ts ON b.time_slot_id = ts.id
        LEFT JOIN users admin ON b.approved_by = admin.id
    `;
    
    let conditions = [];
    let params = [];
    
    if (status) {
        conditions.push('b.status = ?');
        params.push(status);
    }
    
    if (date) {
        conditions.push('b.booking_date = ?');
        params.push(date);
    }
    
    if (sport) {
        conditions.push('t.sport_type LIKE ?');
        params.push(`%${sport}%`);
    }
    
    if (conditions.length > 0) {
        query += ' WHERE ' + conditions.join(' AND ');
    }
    
    query += ' ORDER BY b.created_at DESC';
    
    db.query(query, params, (err, results) => {
        if (err) {
            return res.status(500).json({ message: 'Database error' });
        }
        res.json(results);
    });
});

// Admin - Update booking status with admin tracking
app.patch('/api/admin/bookings/:id/status', authenticateToken, (req, res) => {
    if (req.user.role !== 'admin') {
        return res.status(403).json({ message: 'Admin access required' });
    }
    
    const { id } = req.params;
    const { status, admin_notes } = req.body;
    const admin_id = req.user.id;
    
    // First check if booking exists and get current status
    const checkQuery = 'SELECT status FROM bookings WHERE id = ?';
    db.query(checkQuery, [id], (err, results) => {
        if (err) {
            return res.status(500).json({ message: 'Database error' });
        }
        
        if (results.length === 0) {
            return res.status(404).json({ message: 'Booking not found' });
        }
        
        const currentStatus = results[0].status;
        
        // Prevent certain status changes
        if (currentStatus === 'completed' && status !== 'completed') {
            return res.status(400).json({ message: 'Cannot change status of completed booking' });
        }
        
        // Update booking with admin tracking
        const updateQuery = `
            UPDATE bookings 
            SET status = ?, admin_notes = ?, approved_by = ?, 
                approved_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
        `;
        
        db.query(updateQuery, [status, admin_notes || null, admin_id, id], (err, result) => {
            if (err) {
                return res.status(500).json({ message: 'Database error' });
            }
            
            // Log the admin action
            console.log(`Admin ${req.user.email} changed booking ${id} status from ${currentStatus} to ${status}`);
            
            res.json({ 
                message: 'Booking status updated successfully',
                previousStatus: currentStatus,
                newStatus: status
            });
        });
    });
});

// Get booking statistics for admin dashboard
app.get('/api/admin/stats', authenticateToken, (req, res) => {
    if (req.user.role !== 'admin') {
        return res.status(403).json({ message: 'Admin access required' });
    }
    
    const statsQuery = `
        SELECT 
            COUNT(*) as total_bookings,
            SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending_bookings,
            SUM(CASE WHEN status = 'confirmed' THEN 1 ELSE 0 END) as confirmed_bookings,
            SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) as rejected_bookings,
            SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) as cancelled_bookings,
            SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed_bookings,
            SUM(CASE WHEN status = 'confirmed' OR status = 'completed' THEN total_amount ELSE 0 END) as total_revenue,
            SUM(CASE WHEN DATE(created_at) = CURDATE() THEN 1 ELSE 0 END) as today_bookings,
            SUM(CASE WHEN DATE(created_at) >= DATE_SUB(CURDATE(), INTERVAL 7 DAY) THEN 1 ELSE 0 END) as week_bookings
        FROM bookings
    `;
    
    db.query(statsQuery, (err, results) => {
        if (err) {
            return res.status(500).json({ message: 'Database error' });
        }
        res.json(results[0]);
    });
});

// Get pending bookings count (for notifications)
app.get('/api/admin/pending-count', authenticateToken, (req, res) => {
    if (req.user.role !== 'admin') {
        return res.status(403).json({ message: 'Admin access required' });
    }
    
    const query = 'SELECT COUNT(*) as count FROM bookings WHERE status = "pending"';
    db.query(query, (err, results) => {
        if (err) {
            return res.status(500).json({ message: 'Database error' });
        }
        res.json(results[0]);
    });
});

// Bulk update booking status
app.patch('/api/admin/bookings/bulk-update', authenticateToken, (req, res) => {
    if (req.user.role !== 'admin') {
        return res.status(403).json({ message: 'Admin access required' });
    }
    
    const { booking_ids, status, admin_notes } = req.body;
    const admin_id = req.user.id;
    
    if (!booking_ids || !Array.isArray(booking_ids) || booking_ids.length === 0) {
        return res.status(400).json({ message: 'Invalid booking IDs' });
    }
    
    const placeholders = booking_ids.map(() => '?').join(',');
    const query = `
        UPDATE bookings 
        SET status = ?, admin_notes = ?, approved_by = ?, 
            approved_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
        WHERE id IN (${placeholders})
    `;
    
    const params = [status, admin_notes || null, admin_id, ...booking_ids];
    
    db.query(query, params, (err, result) => {
        if (err) {
            return res.status(500).json({ message: 'Database error' });
        }
        
        res.json({ 
            message: `${result.affectedRows} bookings updated successfully`,
            updated_count: result.affectedRows
        });
    });
});

// Admin - Add notes to booking
app.patch('/api/admin/bookings/:id/notes', authenticateToken, (req, res) => {
    if (req.user.role !== 'admin') {
        return res.status(403).json({ message: 'Admin access required' });
    }
    
    const { id } = req.params;
    const { admin_notes } = req.body;
    
    const query = 'UPDATE bookings SET admin_notes = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?';
    db.query(query, [admin_notes, id], (err, result) => {
        if (err) {
            return res.status(500).json({ message: 'Database error' });
        }
        
        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Booking not found' });
        }
        
        res.json({ message: 'Notes updated successfully' });
    });
});

// Admin - Get dashboard summary
app.get('/api/admin/dashboard', authenticateToken, (req, res) => {
    if (req.user.role !== 'admin') {
        return res.status(403).json({ message: 'Admin access required' });
    }
    
    const dashboardQueries = {
        recentBookings: `
            SELECT b.*, u.name as user_name, t.name as turf_name, ts.slot_name
            FROM bookings b
            JOIN users u ON b.user_id = u.id
            JOIN turfs t ON b.turf_id = t.id
            JOIN time_slots ts ON b.time_slot_id = ts.id
            ORDER BY b.created_at DESC
            LIMIT 10
        `,
        topTurfs: `
            SELECT t.name, COUNT(b.id) as booking_count, SUM(b.total_amount) as revenue
            FROM turfs t
            LEFT JOIN bookings b ON t.id = b.turf_id AND b.status IN ('confirmed', 'completed')
            GROUP BY t.id, t.name
            ORDER BY booking_count DESC
            LIMIT 5
        `,
        monthlyStats: `
            SELECT 
                MONTH(booking_date) as month,
                YEAR(booking_date) as year,
                COUNT(*) as bookings,
                SUM(total_amount) as revenue
            FROM bookings 
            WHERE status IN ('confirmed', 'completed') 
                AND booking_date >= DATE_SUB(CURDATE(), INTERVAL 12 MONTH)
            GROUP BY YEAR(booking_date), MONTH(booking_date)
            ORDER BY year DESC, month DESC
            LIMIT 12
        `
    };
    
    const results = {};
    let completed = 0;
    
    Object.keys(dashboardQueries).forEach(key => {
        db.query(dashboardQueries[key], (err, data) => {
            if (!err) {
                results[key] = data;
            }
            completed++;
            
            if (completed === Object.keys(dashboardQueries).length) {
                res.json(results);
            }
        });
    });
});

// Health check endpoint
app.get('/api/health', (req, res) => {
    res.json({ 
        status: 'OK', 
        message: 'Turf Booking API is running',
        timestamp: new Date().toISOString()
    });
});

// Error handling middleware
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({ message: 'Something went wrong!' });
});

// 404 handler
app.use('*', (req, res) => {
    res.status(404).json({ message: 'Route not found' });
});

app.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT}`);
    console.log(`📊 Admin Dashboard: Access admin panel after login`);
    console.log(`🏟️ Turf Booking API: Ready to serve requests`);
});

// Graceful shutdown
process.on('SIGINT', () => {
    console.log('\n🛑 Shutting down server...');
    db.end(() => {
        console.log('📊 Database connection closed');
        process.exit(0);
    });
});