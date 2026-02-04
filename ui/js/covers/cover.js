/**
 * TIIO Media Player - Advanced Album Cover Generator
 * Creates beautiful, dynamic album covers using JavaScript
 *
 * v2.0 - Refactored for superior visual quality and variation
 */

class CoverArtGenerator {
    constructor() {
        this.cache = new Map();
        this.patterns = [
            'gradient', 'geometric', 'wave', 'particle', 'grid', 'circular', 'organic', 'minimal'
        ];
        
        // 20 diverse, high-quality color palettes
        this.colorPalettes = [
            ['#FF6B6B', '#FFD166', '#06D6A0', '#118AB2', '#073B4C'],
            ['#5D5C61', '#736F72', '#9EA3B0', '#B0B0B0', '#FFFFFF'],
            ['#E07A5F', '#3D405B', '#81B29A', '#F2CC8F', '#F4F1DE'],
            ['#264653', '#2A9D8F', '#E9C46A', '#F4A261', '#E76F51'],
            ['#FAD2E1', '#E2ECE9', '#BEE1E6', '#FDE2E4', '#CDEFEB'],
            ['#001219', '#005F73', '#0A9396', '#94D2BD', '#E9D8A6'],
            ['#231F20', '#BB4430', '#F0EFEB', '#D3D3D3', '#7E7E7E'],
            ['#2D3142', '#BFC0C0', '#FFFFFF', '#EF8354', '#4F5D75'],
            ['#8ECAE6', '#219EBC', '#023047', '#FFB703', '#FB8500'],
            ['#F4E04D', '#2A2A2A', '#D90368', '#00B295', '#5C5C5C'],
            ['#6A040F', '#9D0208', '#D00000', '#DC2F02', '#E85D04'],
            ['#03045E', '#0077B6', '#00B4D8', '#90E0EF', '#CAF0F8'],
            ['#3A0CA3', '#4361EE', '#4895EF', '#4CC9F0', '#F72585'],
            ['#F94144', '#F3722C', '#F8961E', '#F9C74F', ' #90BE6D'],
            ['#1D3557', '#457B9D', '#A8DADC', '#F1FAEE', '#E63946'],
        ];
    }

    /**
     * Generate a unique cover based on text/seed
     */
    generate(text, index = 0, width = 300, height = 300) {
        const cacheKey = `${text}-${index}-${width}-${height}`;
        if (this.cache.has(cacheKey)) {
            return this.cache.get(cacheKey);
        }

        const seed = this.hashCode(text + index);
        const pattern = this.patterns[seed % this.patterns.length];
        const colors = this.colorPalettes[seed % this.colorPalettes.length];
        const primaryText = text.charAt(0).toUpperCase();
        const secondaryText = text.length > 1 ? text.charAt(1).toUpperCase() : '';

        const cover = this.createCover(pattern, colors, primaryText, secondaryText, width, height, seed);
        this.cache.set(cacheKey, cover);
        return cover;
    }

    /**
     * Hash function for consistent seeding
     */
    hashCode(str) {
        let hash = 0;
        for (let i = 0; i < str.length; i++) {
            const char = str.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash; // Convert to 32bit integer
        }
        return Math.abs(hash);
    }
    
    // --- PRIVATE HELPERS ---

    /**
     * Simple seeded pseudo-random number generator
     */
    _seededRandom(seed) {
        let s = seed;
        return function() {
            s = (s * 9301 + 49297) % 233280;
            return s / 233280;
        };
    }
    
    /**
     * Helper to convert hex to rgba
     */
    _hexToRgba(hex, alpha = 1) {
        if (!hex) return `rgba(0,0,0,${alpha})`;
        const r = parseInt(hex.slice(1, 3), 16);
        const g = parseInt(hex.slice(3, 5), 16);
        const b = parseInt(hex.slice(5, 7), 16);
        return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }
    
    /**
     * Helper to get a random item from an array
     */
    _choice(arr, rand) {
        return arr[Math.floor(rand() * arr.length)];
    }

    // --- COVER CREATION ---

    /**
     * Create Cover Image
     */
    createCover(pattern, colors, primaryText, secondaryText, width, height, seed) {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        
        // Attach a seeded random number generator to the context
        ctx.random = this._seededRandom(seed);

        // Create dynamic gradient background
        const angle = ctx.random() * Math.PI * 2;
        const x1 = width / 2 + Math.cos(angle) * width;
        const y1 = height / 2 + Math.sin(angle) * height;
        const x2 = width / 2 - Math.cos(angle) * width;
        const y2 = height / 2 - Math.sin(angle) * height;
        
        const bgGradient = ctx.createLinearGradient(x1, y1, x2, y2);
        bgGradient.addColorStop(0, this._choice(colors, ctx.random));
        bgGradient.addColorStop(0.5, this._choice(colors, ctx.random));
        bgGradient.addColorStop(1, this._choice(colors, ctx.random));
        ctx.fillStyle = bgGradient;
        ctx.fillRect(0, 0, width, height);

        // Apply pattern
        switch (pattern) {
            case 'geometric': this.drawGeometric(ctx, width, height, colors); break;
            case 'wave': this.drawWave(ctx, width, height, colors); break;
            case 'particle': this.drawParticle(ctx, width, height, colors); break;
            case 'grid': this.drawGrid(ctx, width, height, colors); break;
            case 'circular': this.drawCircular(ctx, width, height, colors); break;
            case 'organic': this.drawOrganic(ctx, width, height, colors); break;
            case 'minimal': this.drawMinimal(ctx, width, height, colors); break;
            default: this.drawGradient(ctx, width, height, colors); break;
        }

        // Add finishing touches
        this._addNoise(ctx, width, height);
        this._addVignette(ctx, width, height);

        // Add text overlay
        this.addText(ctx, width, height, primaryText, secondaryText, colors);

        return canvas.toDataURL('image/png');
    }

    // --- PATTERN DRAWING METHODS ---

    drawGeometric(ctx, width, height, colors) {
        const numShapes = 5 + Math.floor(ctx.random() * 10);
        for (let i = 0; i < numShapes; i++) {
            ctx.save();
            ctx.fillStyle = this._hexToRgba(this._choice(colors, ctx.random), 0.1 + ctx.random() * 0.4);
            ctx.strokeStyle = this._hexToRgba(this._choice(colors, ctx.random), 0.3 + ctx.random() * 0.4);
            ctx.lineWidth = 1 + ctx.random() * 3;

            const x = ctx.random() * width;
            const y = ctx.random() * height;
            const size = (width * 0.1) + (ctx.random() * (width * 0.4));
            const rotation = ctx.random() * Math.PI * 2;
            
            ctx.translate(x, y);
            ctx.rotate(rotation);
            
            if (ctx.random() > 0.5) {
                // Rectangle
                ctx.fillRect(-size / 2, -size / 2, size, size);
                if(ctx.random() > 0.7) ctx.strokeRect(-size / 2, -size / 2, size, size);
            } else {
                // Circle
                ctx.beginPath();
                ctx.arc(0, 0, size / 2, 0, Math.PI * 2);
                ctx.fill();
                if(ctx.random() > 0.7) ctx.stroke();
            }
            ctx.restore();
        }
    }

    drawWave(ctx, width, height, colors) {
        const numWaves = 3 + Math.floor(ctx.random() * 5);
        for (let i = 0; i < numWaves; i++) {
            ctx.save();
            ctx.strokeStyle = this._hexToRgba(this._choice(colors, ctx.random), 0.3 + ctx.random() * 0.5);
            ctx.lineWidth = 2 + ctx.random() * 5;
            
            ctx.beginPath();
            const amplitude = (height * 0.1) + (ctx.random() * height * 0.3);
            const frequency = 0.01 + ctx.random() * 0.03;
            const yOffset = height / 2 + (ctx.random() - 0.5) * (height * 0.4);
            const tOffset = ctx.random() * 100;
            
            for (let x = -10; x < width + 10; x += 5) {
                const y = yOffset + amplitude * Math.sin(x * frequency + tOffset);
                if (x === -10) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            }
            ctx.stroke();
            ctx.restore();
        }
    }

    drawParticle(ctx, width, height, colors) {
        const numParticles = 50 + Math.floor(ctx.random() * 100);
        for (let i = 0; i < numParticles; i++) {
            const x = ctx.random() * width;
            const y = ctx.random() * height;
            const size = 1 + ctx.random() * 5;
            
            ctx.fillStyle = this._hexToRgba(this._choice(colors, ctx.random), 0.3 + ctx.random() * 0.6);
            ctx.beginPath();
            ctx.arc(x, y, size, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    drawGrid(ctx, width, height, colors) {
        const gridSize = 20 + Math.floor(ctx.random() * 30);
        for (let x = 0; x < width; x += gridSize) {
            for (let y = 0; y < height; y += gridSize) {
                if (ctx.random() > 0.6) {
                    ctx.fillStyle = this._hexToRgba(this._choice(colors, ctx.random), 0.2 + ctx.random() * 0.5);
                    ctx.fillRect(x, y, gridSize, gridSize);
                } else if (ctx.random() > 0.8) {
                    ctx.strokeStyle = this._hexToRgba(this._choice(colors, ctx.random), 0.1 + ctx.random() * 0.3);
                    ctx.lineWidth = 1 + ctx.random() * 2;
                    ctx.strokeRect(x + gridSize/4, y + gridSize/4, gridSize/2, gridSize/2);
                }
            }
        }
    }

    drawCircular(ctx, width, height, colors) {
        const numCircles = 10 + Math.floor(ctx.random() * 15);
        for (let i = 0; i < numCircles; i++) {
            ctx.save();
            const x = ctx.random() * width;
            const y = ctx.random() * height;
            const radius = (width * 0.05) + (ctx.random() * (width * 0.25));
            
            ctx.fillStyle = this._hexToRgba(this._choice(colors, ctx.random), 0.1 + ctx.random() * 0.4);
            ctx.strokeStyle = this._hexToRgba(this._choice(colors, ctx.random), 0.2 + ctx.random() * 0.4);
            ctx.lineWidth = 1 + ctx.random() * 3;
            
            ctx.beginPath();
            ctx.arc(x, y, radius, 0, Math.PI * 2);
            ctx.fill();
            if (ctx.random() > 0.5) ctx.stroke();
            
            ctx.restore();
        }
    }

    drawOrganic(ctx, width, height, colors) {
        const numLayers = 2 + Math.floor(ctx.random() * 3);
        const centerX = width / 2;
        const centerY = height / 2;
        
        for (let i = numLayers; i > 0; i--) {
            ctx.save();
            ctx.fillStyle = this._hexToRgba(this._choice(colors, ctx.random), 0.2 + ctx.random() * 0.3);
            ctx.beginPath();
            
            const points = 8;
            const baseRadius = (width / 4) * i;
            const variation = baseRadius * 0.5;

            for (let j = 0; j <= points; j++) {
                const angle = (j / points) * Math.PI * 2;
                const radius = baseRadius + (ctx.random() * variation) - (variation / 2);
                const x = centerX + Math.cos(angle) * radius;
                const y = centerY + Math.sin(angle) * radius;
                
                if (j === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            }
            ctx.closePath();
            ctx.fill();
            ctx.restore();
        }
    }

    drawMinimal(ctx, width, height, colors) {
        ctx.save();
        const isVertical = ctx.random() > 0.5;
        const offset = (ctx.random() * 0.4 + 0.3) * (isVertical ? width : height);
        const lineCount = 1 + Math.floor(ctx.random() * 3);
        
        ctx.strokeStyle = this._hexToRgba(this._choice(colors, ctx.random), 0.4 + ctx.random() * 0.4);
        ctx.lineWidth = 2 + ctx.random() * 5;
        
        for(let i=0; i<lineCount; i++) {
            const spacing = (ctx.random() - 0.5) * 20;
            ctx.beginPath();
            if (isVertical) {
                ctx.moveTo(offset + spacing, 0);
                ctx.lineTo(offset + spacing, height);
            } else {
                ctx.moveTo(0, offset + spacing);
                ctx.lineTo(width, offset + spacing);
            }
            ctx.stroke();
        }
        ctx.restore();
    }

    drawGradient(ctx, width, height, colors) {
        // Base gradient is already applied. Add a radial overlay.
        const radial = ctx.createRadialGradient(
            width * (0.2 + ctx.random() * 0.6), 
            height * (0.2 + ctx.random() * 0.6), 
            0, 
            width / 2, 
            height / 2, 
            width * (0.6 + ctx.random() * 0.2)
        );
        radial.addColorStop(0, this._hexToRgba(this._choice(colors, ctx.random), 0.4));
        radial.addColorStop(1, 'transparent');
        ctx.fillStyle = radial;
        ctx.fillRect(0, 0, width, height);
    }
    
    // --- FINISHING TOUCHES & TEXT ---

    _addNoise(ctx, width, height) {
        ctx.save();
        ctx.globalAlpha = 0.08;
        for (let i = 0; i < 5000; i++) {
            ctx.fillStyle = (Math.random() > 0.5) ? 'white' : 'black';
            ctx.fillRect(
                Math.random() * width,
                Math.random() * height,
                1,
                1
            );
        }
        ctx.restore();
    }
    
    _addVignette(ctx, width, height) {
        const outerRadius = width * 0.8;
        const innerRadius = width * 0.3;
        const gradient = ctx.createRadialGradient(width/2, height/2, innerRadius, width/2, height/2, outerRadius);
        gradient.addColorStop(0, 'rgba(0, 0, 0, 0)');
        gradient.addColorStop(1, 'rgba(0, 0, 0, 0.3)');
        
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, width, height);
    }

    addText(ctx, width, height, primaryText, secondaryText) {
        ctx.save();
        
        const text = secondaryText ? primaryText + secondaryText : primaryText;
        const fontSize = Math.floor(width / (secondaryText ? 4.2 : 3.2));
        
        ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
        ctx.font = `bold ${fontSize}px "Inter", "Helvetica Neue", "Arial", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        
        // More subtle, modern shadow
        ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
        ctx.shadowBlur = 8;
        ctx.shadowOffsetX = 1;
        ctx.shadowOffsetY = 2;
        
        ctx.fillText(text, width / 2, height / 2);
        
        ctx.restore();
    }

    // --- BATCH METHODS ---

    /**
     * Generate cover for a media item
     */
    generateForMedia(mediaItem, index = 0) {
        const text = mediaItem.name || 'Media';
        return this.generate(text, index);
    }

    /**
     * Batch generate covers
     */
    generateBatch(mediaItems) {
        return mediaItems.map((item, index) => {
            return {
                ...item,
                coverUrl: this.generateForMedia(item, index)
            };
        });
    }
}

// Export for use
if (typeof window !== 'undefined') {
    window.CoverArtGenerator = CoverArtGenerator;
}